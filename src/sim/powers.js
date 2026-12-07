// What towers do that is not a shot: spearmen, dogs, mills and bells, and the ways a bolt can be special. A power is an
// entry in UK.POWERS, named by a tower's `attack`:
//   refit(sim, t)      its numbers changed (built, upgraded, a neighbour came or went)
//   step(sim, t, dt)   every tick, instead of aiming and shooting
// The rest are methods the engine calls at the right moment. Like sim.js: no DOM, no clock, no Math.random.
(function (UK) {
  'use strict';

  const P = UK.POWERS = {};
  const { clamp } = UK;
  const byId = (a, b) => a.id - b.id;
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // Moves a unit toward a spot, easing in over the last step so it never jitters. Returns how far is left.
  function walk(u, x, y, step) {
    const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
    if (d > 1e-4) {
      const go = Math.min(step, d * 0.3);
      u.x += dx / d * go; u.y += dy / d * go; u.stride += go;
      if (d > 0.06) face(u, dx / d, dy / d);
    }
    return d;
  }
  const face = (u, x, y) => { const k = 0.22; u.hx += (x - u.hx) * k; u.hy += (y - u.hy) * k; };
  const unit = (sim, t, kind) => ({ id: sim.nextId++, kind, x: t.x, y: t.y, px: t.x, py: t.y, hx: 0.7, hy: 0.7, stride: 0, hp: 1, maxHp: 1, cool: 0, down: 0, calm: 9, struck: 99, bites: 0, target: null, holds: 1, born: sim.tick });

  // ---- Barracks: men who hold the road ----

  const AGGRO = 1.05, REACH = 0.8;
  UK.bite = (e) => Math.min(40, 2 + 2.5 * e.def.rank);     // damage a second that an enemy does to the man in its way

  P.men = {
    refit(sim, t) {
      const s = t.stats, boost = sim.towers.reduce((m, o) => Math.max(m, o.stats.fleet), 0), units = t.units || (t.units = []);
      t.boost = 1 + boost;
      if (!t.rally || (far(t, t.rally) > s.range + 0.01 && t.rally.road)) t.rally = sim.rallySpot(t.x, t.y, s.range) || { x: t.x + 0.6, y: t.y + 0.6, road: false };
      t.extra = t.extra || 0;
      const want = [];
      for (let i = 0; i < s.men + t.extra; i++) want.push(s.knights ? 'knight' : 'spearman');
      if (s.captain) want.push('captain');
      for (let i = 0; i < s.scouts; i++) want.push('scout');
      while (units.length > want.length) units.pop();
      want.forEach((kind, i) => {
        const u = units[i] || (units[i] = unit(sim, t, kind)), was = u.maxHp, share = u.hp / was;
        u.kind = kind; u.holds = kind === 'captain' ? 3 : kind === 'knight' ? 2 : 1;
        u.maxHp = (kind === 'captain' ? s.captain : kind === 'scout' ? s.manHp * 0.8 : s.manHp) * t.boost;
        u.hp = u.down > 0 ? u.hp : share * u.maxHp;
        u.dmg = s.dmg * (kind === 'captain' ? 3 : 1) * t.boost;
      });
      this.post(sim, t);
    },
    // Where each man stands: in two files along the road, around the rally point.
    post(sim, t) {
      const n = t.units.length, r = t.rally;
      t.units.forEach((u, i) => {
        if (r.road) {
          const p = sim.map.at(r.route, clamp(r.dist + ((i >> 1) - ((n - 1) >> 1) / 2) * 0.46, 0.5, sim.map.routes[r.route].length - 0.5), {}), side = (i & 1 ? -1 : 1) * 0.24;
          u.post = { x: p.x - p.hy * side, y: p.y + p.hx * side, hx: -p.hx, hy: -p.hy };
        } else u.post = { x: r.x + (i % 3) * 0.28 - 0.28, y: r.y + Math.floor(i / 3) * 0.28, hx: 0.7, hy: 0.7 };
      });
    },
    step(sim, t, dt) {
      const s = t.stats, rate = s.rate * sim.haste(t), held = new Set();
      if (s.grow) {
        const extra = clamp(Math.floor((t.wavePops || 0) / s.grow), 0, s.growMax - s.men);
        if (extra !== t.extra) { t.extra = extra; this.refit(sim, t); sim.emit('muster', { tower: t }); }
      }
      for (const u of t.units) if (u.down <= 0 && u.target && !u.target.dead && u.holding) held.add(u.target);
      for (const u of t.units) {
        u.px = u.x; u.py = u.y; u.struck += dt; u.cool -= dt * rate; u.calm += dt;
        if (u.down > 0) {
          u.down -= dt;
          if (u.down <= 0) { u.x = u.px = t.x + 0.35; u.y = u.py = t.y + 0.35; u.hp = u.maxHp; u.born = sim.tick; sim.emit('muster', { tower: t }); }
          continue;
        }
        if (u.calm > 2 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.07 * dt);
        if (u.kind === 'scout') sim.near(u.x, u.y, 1.9, (e) => { e.revealed = Math.max(e.revealed, 0.5); });
        // whoever comes: one nobody holds yet if this man can hold it, otherwise he helps with the nearest
        if (u.target && (u.target.dead || far(u.target, u.post) > AGGRO + 0.7 || !sim.targetable(u.target, t))) u.target = null;
        if (!u.target) {
          let best = null, bestScore = Infinity;
          sim.near(u.post.x, u.post.y, AGGRO, (e) => {
            if (!sim.targetable(e, t)) return;
            const score = Math.hypot(e.x - u.x, e.y - u.y) + (held.has(e) ? 2 : 0) + (holdable(e) ? 0 : 4);
            if (score < bestScore || (score === bestScore && e.id < best.id)) { best = e; bestScore = score; }
          });
          u.target = best;
          u.holding = !!best && holdable(best) && !held.has(best);
          if (u.holding) held.add(best);
        }
        if (u.target && !u.holding && holdable(u.target) && !held.has(u.target)) { u.holding = true; held.add(u.target); }      // steps in for a fallen man
        const e = u.target;
        if (!e) { if (walk(u, u.post.x, u.post.y, 1.9 * dt) < 0.12) face(u, u.post.hx, u.post.hy); continue; }
        const d = far(u, e), gap = 0.26 + e.def.size * 0.4, side = (u.id & 1 ? 1 : -1) * (u.holding ? 0.06 : 0.3);
        walk(u, e.x + e.hx * gap - e.hy * side, e.y + e.hy * gap + e.hx * side, 2.4 * dt);
        face(u, (e.x - u.x) / (d || 1), (e.y - u.y) / (d || 1));
        if (d > REACH + e.def.size * 0.4) continue;
        if (u.holding) {
          hold(e);
          let hurt = UK.bite(e), n = 1;
          if (u.holds > 1) sim.near(u.x, u.y, 0.75, (o) => { if (o !== e && n < u.holds && holdable(o) && !held.has(o) && sim.targetable(o, t)) { n++; hold(o); hurt += UK.bite(o); } });
          u.hp -= hurt * dt; u.calm = 0;
          if (u.hp <= 0) { u.down = s.respawn; u.target = null; u.holding = false; sim.emit('manDown', { x: u.x, y: u.y, kind: u.kind }); continue; }
        }
        if (u.cool <= 0) {
          u.cool = 1; u.struck = 0;
          sim.emit('stab', { x: e.x, y: e.y, unit: u });
          sim.hit(e, u.dmg, s.dtype, s, t);
        }
      }
      // the column behind leans around the men instead of walking through them
      for (const u of t.units) if (u.down <= 0 && u.calm < 0.5) sim.near(u.x, u.y, 0.7, (e) => {
        if (e.gripTime > 0) return;
        const side = (e.x - u.x) * -e.hy + (e.y - u.y) * e.hx;
        e.lane = clamp(e.lane + (side >= 0 ? 0.5 : -0.5) * dt, -0.42, 0.42);
      });
    },
  };
  const holdable = (e) => !e.def.boss && !e.def.hover;
  const hold = (e) => { e.gripTime = 0.12; };

  // ---- Hound Kennel: dogs who hunt on their own ----

  UK.burden = (type) => UK.leakCost(type);
  P.dogs = {
    refit(sim, t) {
      const s = t.stats, units = t.units || (t.units = []);
      while (units.length > s.dogs) units.pop();
      for (let i = 0; i < s.dogs; i++) {
        const u = units[i] || (units[i] = unit(sim, t, 'dog')), a = i * 2.4 + 0.6, r = 0.62 + (i % 3) * 0.16;
        u.kind = s.alpha && i === 0 ? 'alpha' : s.prime ? 'prime' : s.detect && s.revealTime ? 'seer' : t.tiers[0] >= 1 ? 'hound' : 'dog';
        u.post = { x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r, hx: Math.cos(a), hy: Math.sin(a) };
        if (u.born === sim.tick) { u.x = u.px = u.post.x; u.y = u.py = u.post.y; u.hx = u.post.hx; u.hy = u.post.hy; }
        u.dmg = u.kind === 'alpha' ? s.alpha : s.dmg;
      }
    },
    step(sim, t, dt) {
      const s = t.stats, rate = s.rate * sim.haste(t), claims = new Map(), leash = s.everywhere ? Infinity : s.range + 1.2;
      const prey = (e) => sim.targetable(e, t) && e.dist > 1.5;
      if (s.prime) {
        let best = null;
        for (const e of sim.enemies) if (!e.dead && !(e.down > 0) && e.dist > 0.5 && (!best || e.maxHp > best.maxHp || (e.maxHp === best.maxHp && (e.hp > best.hp || (e.hp === best.hp && e.id < best.id))))) best = e;
        if (best) { best.primed = 0.3; if (s.revealTime) best.revealed = Math.max(best.revealed, 0.3); }
      }
      for (const u of t.units) {
        if (u.target && (u.target.dead || far(u.target, t) > leash || !prey(u.target))) u.target = null;
        if (u.target) claims.set(u.target, (claims.get(u.target) || 0) + 1);
      }
      for (const u of t.units) {
        u.px = u.x; u.py = u.y; u.struck += dt; u.cool -= dt * rate;
        if (!u.target) {
          let best = null, bestScore = -Infinity;
          const look = (e) => {
            if (!prey(e)) return;
            const left = e.dist - sim.map.routes[e.route].length;
            const score = left * 0.2 - far(u, e) - (claims.get(e) || 0) * (s.hunt ? 4 : 9) + (s.hunt ? UK.burden(e.type) : 0);
            if (score > bestScore || (score === bestScore && e.id < best.id)) { best = e; bestScore = score; }
          };
          if (s.everywhere) sim.enemies.forEach((e) => { if (!e.dead) look(e); }); else sim.near(t.x, t.y, sim.rangeOf ? sim.rangeOf(t) : s.range, look);
          u.target = best;
          if (best) claims.set(best, (claims.get(best) || 0) + 1);
        }
        const e = u.target;
        if (!e) { if (walk(u, u.post.x, u.post.y, s.dogSpeed * 0.7 * dt) < 0.12) face(u, u.post.hx, u.post.hy); continue; }
        const a = u.id * 2.4, gap = 0.2 + e.def.size * 0.35;
        walk(u, e.x + Math.cos(a) * gap, e.y + Math.sin(a) * gap, s.dogSpeed * (u.kind === 'alpha' ? 1.15 : 1) * dt);
        const d = far(u, e);
        if (s.revealTime && d < 1.4) e.revealed = Math.max(e.revealed, s.revealTime);
        if (d > 0.5 + e.def.size * 0.4) continue;
        face(u, (e.x - u.x) / (d || 1), (e.y - u.y) / (d || 1));
        if (u.kind === 'alpha' && s.drag && !e.def.boss) { e.gripTime = 0.12; e.knock = Math.max(e.knock, s.drag * dt); }
        if (u.cool > 0) continue;
        u.cool = 1; u.struck = 0; u.bites++;
        const dmg = u.dmg * (s.hunt ? Math.min(2, 1 + s.hunt * UK.burden(e.type)) : 1), { type, x, y } = e;
        sim.emit('bite', { x, y, unit: u });
        sim.hit(e, dmg, s.dtype, s, t);
        if (s.kin) {
          const kin = [];
          sim.near(x, y, 1, (o) => { if (o !== e && o.type === type) kin.push(o); });
          kin.sort(byId);
          for (const o of kin) sim.hit(o, dmg * s.kin, s.dtype, s, t);
        }
      }
    },
  };

  // ---- Log Mill ----

  P.mill = {
    refit(sim, t) { t.died = t.died || {}; },
    step(sim, t, dt) {
      const s = t.stats;
      if (s.strip || s.pattern) sim.near(t.x, t.y, s.range, (e) => {
        if (s.strip) { e.cursed = Math.max(e.cursed, 0.3); if (e.shield > 0) e.shield = Math.max(0, e.shield - (e.maxHp + 20) * dt); }
        if (s.pattern && t.died[e.type] >= s.patternAfter) { e.pattern = s.pattern; e.patternTime = 0.3; }
      });
      if (!s.flood) return;
      t.cool -= dt * sim.haste(t);
      if (t.cool > 0) return;
      t.cool = 0;
      // a little ahead of whoever is furthest along on each road, then down toward the breach
      const ahead = sim.map.routes.map(() => -1);
      sim.near(t.x, t.y, s.range, (e) => { ahead[e.route] = Math.max(ahead[e.route], e.dist); });
      if (ahead.every((d) => d < 0)) return;
      t.cool = s.floodEvery; t.shotAge = 0;
      const seen = new Set(), starts = [];
      ahead.forEach((d, route) => {
        if (d < 0) return;
        const dist = Math.min(d + 1.6, sim.map.routes[route].length - 0.2), p = sim.map.at(route, dist, {});
        starts.push({ id: sim.nextId++, tower: t, s, route, dist, from: dist, length: 9, x: p.x, y: p.y, px: p.x, py: p.y, hx: -p.hx, hy: -p.hy, seen, twin: false });
      });
      sim.floods.push(...starts);
      sim.emit('flood', { tower: t, x: starts[0].x, y: starts[0].y });
    },
  };

  // ---- Bell Tower ----

  P.toll = {
    step(sim, t, dt) {
      const s = t.stats;
      t.cool -= dt * sim.haste(t);
      if (t.cool > 0) return;
      t.cool = 0;
      const heard = [];
      sim.near(t.x, t.y, s.range, (e) => heard.push(e));
      if (!heard.length) return;
      t.cool = 1 / s.rate; t.shotAge = 0;
      heard.sort(byId);
      sim.emit('toll', { tower: t, x: t.x, y: t.y, r: s.range });
      if (sim.toll) sim.toll(t.x, t.y, s.range);      // it lights what an Eclipse has put out
      const share = s.share / heard.length;
      for (const e of heard) {
        e.revealed = Math.max(e.revealed, s.revealTime);
        if (s.crash) { e.crash = s.crash; e.crashTime = s.crashTime; e.crashBy = t; }
        sim.hit(e, share, s.dtype, s, t);
      }
      if (s.echo) for (const o of sim.towers) {
        if (o === t || o.stats.attack === 'toll' || o.stats.attack === 'mill' || far(o, t) > s.range) continue;
        o.cool = 0;
        for (const u of o.units || []) u.cool = 0;
      }
    },
  };

  // ---- what the engine calls ----

  Object.assign(UK.Sim.prototype, {
    haste(t) { const s = t.stats; return (1 + t.rateBuff) * (s.rage && this.sinceLeak < s.rageTime ? s.rage : 1); },

    // A slow mount. True once it points at the enemy.
    turnTo(t, e, dt) {
      const aim = this.lead(e, far(t, e) / t.stats.speed), want = Math.atan2(aim.y - t.y, aim.x - t.x), off = Math.atan2(Math.sin(want - t.aim), Math.cos(want - t.aim));
      t.aim += clamp(off, -t.stats.turn * dt, t.stats.turn * dt);
      return Math.abs(off) < 0.2 && t.cool <= 0;
    },

    // What makes one bolt special, as it leaves.
    dress(o, e, aim, d) {
      const s = o.s, t = o.tower;
      o.width = s.width; o.struck = 0;
      t.volley++;
      if (s.golden && t.volley % s.golden === 0) { o.golden = true; o.pierce = 1e9; o.width += 0.15; o.life *= 1.7; }
      if (s.runs) { o.pierce = 1e9; o.run = { route: e.route, dist: clamp(e.dist + (e.pace || 0) * d / s.speed, 1, this.map.routes[e.route].length), lane: e.laneAt, after: Math.hypot(aim.x - t.x, aim.y - t.y) / s.speed }; }
      for (let k = 1; k < s.abreast; k++) {
        const off = (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 0.3, len = Math.hypot(o.vx, o.vy) || 1, ox = -o.vy / len * off, oy = o.vx / len * off;
        this.shots.push({ ...o, id: this.nextId++, seen: new Set(), x: o.x + ox, y: o.y + oy, px: o.px + ox, py: o.py + oy, sx: o.sx + ox, sy: o.sy + oy, run: o.run && { ...o.run, lane: clamp(o.run.lane + off, -0.45, 0.45) } });
      }
    },
    strike(o, e) {
      const s = o.s;
      o.seen.add(e.id); o.pierce--;
      const dmg = o.dmg * (1 + Math.min(1, s.ramp * o.struck++));
      this.hit(e, dmg, o.golden ? 'heavy' : s.dtype, s, o.tower);
    },
    joinRoad(o) { o.kind = 'run'; o.leg = -1; o.dead = false; o.end = o.run.dist; o.seen.clear(); },
    // Along the road to the breach and back again.
    runRoad(o, dt) {
      const r = o.run, step = o.s.speed * 0.8 * dt;
      r.dist += step * o.leg;
      if (o.leg < 0 && r.dist < 1.2) { o.leg = 1; o.seen.clear(); o.struck = 0; }
      if (o.leg > 0 && r.dist >= o.end) { o.dead = true; return; }
      const p = this.map.at(r.route, r.dist, {}), x = p.x - p.hy * r.lane, y = p.y + p.hx * r.lane, k = Math.min(1, dt * 14);
      o.x += (x - o.x) * k; o.y += (y - o.y) * k;
      o.vx = p.hx * o.leg * o.s.speed; o.vy = p.hy * o.leg * o.s.speed;
      const struck = [];
      this.near(o.x, o.y, 0.18 + o.width, (e) => { if (!o.seen.has(e.id)) struck.push(e); });
      struck.sort(byId);
      for (const e of struck) if (!e.dead) this.strike(o, e);
    },

    // Armor and the like, halved for whatever a Hound of the Hunt has found.
    weaken(e, through) { return e.primed > 0 && through > 0 && through < 1 ? (1 + through) / 2 : through; },

    // What has died here often hurts more here.
    worn(e) { return e.patternTime > 0 ? 1 + e.pattern : 1; },

    // How freely an enemy walks: a man in its way or a dog on its leg slows it to a crawl, and it eases in and out.
    grip(e, dt) {
      if (e.primed > 0 && e.hp > e.hpWas) e.hp = (e.hp + e.hpWas) / 2;      // and it heals half as fast
      e.grip = clamp(e.grip + (e.gripTime > 0 ? 4 : -4) * dt, 0, 0.9);
      return (1 - e.grip) * (e.primed > 0 ? (e.def.boss ? 0.75 : 0.5) : 1);
    },

    // The nearest spot on any road within r of a point, or null.
    roadNear(x, y, r) {
      let best = null, bestD = r;
      this.map.routes.forEach((line, route) => {
        for (let i = 16; i < line.xs.length - 16; i += 2) {
          const d = Math.hypot(line.xs[i] - x, line.ys[i] - y);
          if (d < bestD - 1e-6) { bestD = d; best = { x: line.xs[i], y: line.ys[i], route, dist: i / 16, road: true }; }
        }
      });
      return best;
    },
    // Where men would stand if nobody said: in range, on the road that most routes share, as near as may be.
    rallySpot(x, y, r) {
      let best = null, bestScore = -Infinity;
      this.map.routes.forEach((line, route) => {
        for (let i = 16; i < line.xs.length - 16; i += 4) {
          const d = Math.hypot(line.xs[i] - x, line.ys[i] - y);
          if (d > r) continue;
          let shared = 0;
          for (const o of this.map.routes) for (let k = 0; k < o.xs.length; k += 4) if (Math.hypot(o.xs[k] - line.xs[i], o.ys[k] - line.ys[i]) < 0.3) { shared++; break; }
          const score = shared * 10 - d;
          if (score > bestScore + 1e-6) { bestScore = score; best = { x: line.xs[i], y: line.ys[i], route, dist: i / 16, road: true }; }
        }
      });
      return best;
    },
    // An order: where a Barracks' men stand. False if that is too far from the tower or from a road.
    setRally(id, x, y) {
      const t = this.tower(id);
      if (!t || t.stats.attack !== 'men') return false;
      const p = this.roadNear(x, y, 0.9);
      if (!p || far(p, t) > t.stats.range) return false;
      t.rally = p;
      P.men.post(this, t);
      for (const u of t.units) { u.target = null; u.holding = false; }
      this.emit('rally', { tower: t, x: p.x, y: p.y });
      return true;
    },

    powersAtWave() {
      const fleet = this.towers.some((t) => t.stats.fleet);
      for (const t of this.towers) {
        if (t.stats.attack !== 'men') continue;
        t.wavePops = 0; t.extra = 0;
        if (fleet) for (const u of t.units) { if (u.down > 0) { u.down = 0; u.x = u.px = t.x + 0.35; u.y = u.py = t.y + 0.35; } u.hp = u.maxHp; }
        P.men.refit(this, t);
      }
    },
    // Called as the pop is paid: returns what the mills add, and starts what else a death sets off.
    powersAtPop(e) {
      let best = null;
      for (const t of this.towers) {
        const s = t.stats;
        if (s.grow && t.rally && far(e, t.rally) < 2.2) t.wavePops = (t.wavePops || 0) + 1;
        if (s.attack !== 'mill' || far(e, t) > s.range) continue;
        t.died[e.type] = (t.died[e.type] || 0) + 1;
        if (!best || s.goldBoost > best.stats.goldBoost) best = t;
      }
      if (e.crashTime > 0) this.bursts.push({ x: e.x, y: e.y, dmg: e.maxHp * e.crash, wait: 0.1, tower: e.crashBy });
      if (!best) return 0;
      const due = e.def.gold * best.stats.goldBoost + (best.due || 0), gold = Math.floor(due + 1e-9);
      best.due = due - gold; best.earned += gold; e.bonus = gold;
      return gold;
    },
    powersAtWaveEnd() {
      const held = this.gold;
      let interest = false;
      for (const t of this.towers) {
        const s = t.stats;
        if (!s.waveGold) continue;
        // one treasury pays interest: the gold is only held once
        const extra = s.interest && !interest ? Math.min(s.interestMax, Math.floor(held * s.interest)) : 0;
        if (extra) interest = true;
        this.gold += s.waveGold + extra; t.earned += s.waveGold + extra;
        this.emit('tithe', { tower: t, gold: s.waveGold + extra });
      }
    },

    stepPowers(dt) {
      this.sinceLeak += dt;
      if (this.leaks > this.leaksSeen) { this.leaksSeen = this.leaks; this.sinceLeak = 0; }
      if (this.wave > this.waveSeen) { this.waveSeen = this.wave; this.powersAtWave(); }
      if (this.state === 'build' && this.floods.length) this.floods.length = 0;
      for (const t of this.towers) if (t.silenced > 0 && t.units) for (const u of t.units) { u.px = u.x; u.py = u.y; }      // they stand where they are
      for (const f of this.floods) {
        f.px = f.x; f.py = f.y; f.dist -= 4.5 * dt;
        const p = this.map.at(f.route, f.dist, {});
        f.x = p.x; f.y = p.y; f.hx = -p.hx; f.hy = -p.hy;
        f.twin = this.floods.some((o) => o.id < f.id && o.seen === f.seen && far(o, f) < 0.4);     // two roads in one: draw it once
        const struck = [];
        this.near(f.x, f.y, 0.6, (e) => { if (!f.seen.has(e.id)) struck.push(e); });
        struck.sort(byId);
        for (const e of struck) { f.seen.add(e.id); this.hit(e, f.s.flood, 'blast', f.s, f.tower); }
      }
      if (this.floods.length) this.floods = this.floods.filter((f) => f.dist > Math.max(1, f.from - f.length));
      if (this.bursts.length) {
        for (const b of this.bursts) b.wait -= dt;
        const now = this.bursts.filter((b) => b.wait <= 0);
        this.bursts = this.bursts.filter((b) => b.wait > 0);
        for (const b of now) {
          const struck = [];
          this.near(b.x, b.y, 0.9, (e) => struck.push(e));
          struck.sort(byId);
          this.emit('crash', { x: b.x, y: b.y, r: 0.9 });
          for (const e of struck) this.hit(e, b.dmg, 'blast', null, b.tower);
        }
      }
    },
  });
})(globalThis.UK = globalThis.UK || {});
