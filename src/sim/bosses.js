// What each boss does, as traits. They are entries like those in traits.js, kept apart because they are long.
(function (UK) {
  'use strict';

  const T = UK.TRAITS;
  const toGo = (sim, e) => sim.map.routes[e.route].length - e.dist;

  // The Storm Herald. Silences the nearest tower and sheds Imps; at half health it parts, half to each road.
  T.pagers = {
    label: 'Silences towers',
    init: (e, v) => { e.paging = v.every * 0.4; },
    update: (e, v, sim, dt) => {
      e.paging += dt;
      if (e.paging >= v.every) {
        e.paging = 0;
        let best = null, bestD = Infinity;
        for (const t of sim.towers) { const d = Math.hypot(t.x - e.x, t.y - e.y); if (t.silenced <= 0 && d < bestD) { best = t; bestD = d; } }
        if (best) { best.silenced = best.silencedFor = v.silence; sim.emit('silence', { x: e.x, y: e.y, enemy: e, tower: best }); }
        for (let i = 0; i < v.drops; i++) sim.spawn('null', { route: e.route, dist: Math.max(0, e.dist + 0.5 - i * 0.3), wave: e.wave });
        sim.emit('shed', { x: e.x, y: e.y, enemy: e });
      }
      if (e.type === 'storm' && e.hp <= e.maxHp / 2) part(e, sim);
    },
  };
  function part(e, sim) {
    const routes = sim.map.routes;
    e.dead = true;
    for (let i = 0; i < 2; i++) {
      const route = (e.route + i) % routes.length, half = sim.spawn('squall', { route, dist: Math.max(0, routes[route].length - toGo(sim, e) - i * 0.9), wave: e.wave });
      half.hp = half.maxHp = e.hp / 2;
      half.whole = e.maxHp; half.paging = e.paging * 0.5 + i * 3;
      half.slow = e.slow; half.slowTime = e.slowTime; half.revealed = e.revealed;
      sim.glide(half, e, 2.6);      // it drifts to its own road, however far that is
    }
    sim.emit('part', { x: e.x, y: e.y, enemy: e });
  }

  // The Eclipse: puts out a quarter of the map, then raises armor, then runs and lets out what it swallowed.
  T.outage = {
    label: 'Three phases',
    init: (e) => { e.phase = 1; e.dim = 16; e.letOut = 0; e.out = 0; e.stride = 1; },
    update: (e, v, sim, dt) => {
      const f = e.hp / e.maxHp, phase = f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
      if (phase > e.phase) { e.phase = phase; sim.emit('phase', { x: e.x, y: e.y, enemy: e, phase }); }
      e.dim += dt;
      if (e.dim >= 24) { e.dim = 0; sim.darken(e.x, e.y, e); }
      if (e.phase < 3) return;
      e.stride = Math.min(0.5 / 0.3, e.stride + dt * 0.3);
      e.letOut += dt;
      if (e.letOut >= 7 && e.out < 6) { e.letOut = 0; e.out++; sim.spawn('monolith', { route: e.route, dist: Math.max(0, e.dist - 0.9), wave: e.wave }); sim.emit('shed', { x: e.x, y: e.y, enemy: e }); }
    },
    speed: (e) => e.stride,
    damage: (e, v, hit) => (e.phase === 2 && e.sundered <= 0 && hit.dtype !== 'blast' && hit.dtype !== 'heavy' ? 0.1 : 1),
    gone: (e, v, sim) => { sim.dark = null; },
  };

  // The Kraken: swims up to the road and lies across it. Its head is under the water while more than two arms are up.
  const REST = 40, DRAIN = 6;
  T.kraken = {
    label: 'Arms first',
    init: (e, v, sim) => {
      const k = sim.map.def.kraken || inland(sim), route = k.route;
      e.swim = k.path; e.swum = 0; e.leg = 0; e.rest = 0; e.arms = []; e.rising = 0;
      e.route = route; e.dist = along(sim, route, ...(k.arms[1] || k.path[k.path.length - 1]));
      e.lane = e.laneAt = 0;
      e.free = { x: k.path[0][0], y: k.path[0][1] };
      e.hx = -1; e.hy = 0; e.spots = k.arms;
    },
    update: (e, v, sim, dt) => {
      const to = e.swim[e.leg + 1];
      e.rising = Math.min(1, e.rising + dt / 3);
      if (to) {
        const dx = to[0] - e.free.x, dy = to[1] - e.free.y, d = Math.hypot(dx, dy), go = e.def.speed * 2.4 * sim.diff.speed * (1 - e.slow) * dt;
        if (d <= go) { e.free.x = to[0]; e.free.y = to[1]; e.leg++; } else { e.free.x += dx / d * go; e.free.y += dy / d * go; }
        const turn = Math.min(1, dt * 1.5); e.hx += (dx / (d || 1) - e.hx) * turn; e.hy += (dy / (d || 1) - e.hy) * turn;
        return;
      }
      if (!e.settled) {
        e.settled = true;
        e.spots.forEach(([x, y], i) => {
          const arm = sim.spawn('tentacle', { route: e.route, dist: along(sim, e.route, x, y), lane: 0, wave: e.wave });
          arm.head = e; arm.rising = -0.25 * i; e.arms.push(arm);
        });
        sim.emit('settle', { x: e.x, y: e.y, enemy: e });
      }
      const turn = Math.min(1, dt * 0.8); e.hx += (0.35 - e.hx) * turn; e.hy += (0.94 - e.hy) * turn;     // settles facing its arms
      e.rest += dt;
      if (e.rest > REST + DRAIN) { e.rest -= DRAIN; sim.lose(1, e); }     // nothing gets through, and that is downtime too
    },
    targetable: (e) => open(e),
    damage: (e) => (open(e) ? 1 : 0),
    gone: (e, v, sim) => { for (const a of e.arms) if (!a.dead) { a.dead = true; sim.emit('sink', { x: a.x, y: a.y, enemy: a }); } },
  };
  const open = (e) => e.settled && e.arms.filter((a) => !a.dead).length <= 2;
  UK.krakenOpen = open;

  T.rooted = {
    label: 'Across the road',
    update: (e, v, sim, dt) => { e.rising = Math.min(1, e.rising + dt / 1.6); },
    targetable: (e) => e.rising > 0.4,
  };

  // Where along a route a spot is nearest.
  function along(sim, route, x, y) {
    const r = sim.map.routes[route];
    let best = 0, bd = Infinity;
    for (let i = 0; i < r.xs.length; i++) { const d = (r.xs[i] - x) ** 2 + (r.ys[i] - y) ** 2; if (d < bd) { bd = d; best = i; } }
    return best / 16;
  }
  // A map that does not say where its Kraken swims: it comes up beside the middle of the last road.
  function inland(sim) {
    const route = sim.map.routes.length - 1, r = sim.map.routes[route], at = (d) => { const p = sim.map.at(route, d, {}); return [p.x, p.y]; }, mid = r.length * 0.5, p = sim.map.at(route, mid, {});
    return { route, path: [[p.x - p.hy * 2.6, p.y + p.hx * 2.6], [p.x - p.hy * 1.7, p.y + p.hx * 1.7]], arms: [-1.7, -0.6, 0.6, 1.7].map((d) => at(mid + d)) };
  }

  // What the bar at the top shows: { name, hp, max, notches, note } for the boss on the field, or null. The parts of one boss
  // share a bar; the Eclipse comes before the Kraken when both are there.
  UK.bossStatus = (sim) => {
    let lead = null, hp = 0, max = 0, arms = 0;
    const order = ['outage', 'storm', 'kraken'];
    for (const e of sim.enemies) if (e.def.boss && !e.dead && (!lead || order.indexOf(e.def.boss) < order.indexOf(lead.def.boss))) lead = e;
    if (!lead) return null;
    for (const e of sim.enemies) {
      if (e.dead || e.def.boss !== lead.def.boss) continue;
      if (e.type === 'tentacle') { arms++; continue; }
      hp += e.hp; max = Math.max(max, e.whole || e.maxHp);
    }
    const kind = lead.def.boss;
    let note = '';
    if (kind === 'outage') note = ['The sun is going out', 'Armor up: only blast and heavy land', 'It runs for the gate'][(lead.phase || 1) - 1];
    if (kind === 'storm') note = lead.type === 'squall' ? 'Parted between the roads' : 'Silencing towers';
    if (kind === 'kraken') note = arms > 2 ? `${arms} arms across the road` : arms || (lead.rest || 0) > 0 ? 'The head is open' : 'Coming up the water';
    return { kind, name: UK.ENEMIES[kind].name, hp, max, notches: { outage: [0.33, 0.66], storm: [0.5], kraken: [] }[kind], note };
  };
})(globalThis.UK = globalThis.UK || {});
