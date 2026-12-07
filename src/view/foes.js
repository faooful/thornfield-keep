// How an enemy is drawn beyond its picture: which picture, what ails or protects it, what it is about to do. Everything
// here swells, fills or fades; nothing appears at once.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2;

  // Which kit an enemy wears.
  UK.kitKey = (e) => {
    const marks = UK.ENEMY_ART[e.type].marks;
    if (e.type === 'outage') return e.phase === 2 ? 'outage:plated' : e.phase === 3 ? 'outage:broken' : 'outage';
    if (marks) for (const m of marks) if (e.traits[m] && !e.def.traits[m]) return `${e.type}:${m}`;
    return e.other ? `${e.type}:other` : e.type;
  };
  // Every kit the 40 waves need, in the order they are needed: [{ key, first }].
  UK.enemyOrder = () => {
    const first = new Map(), add = (key, w) => { if (!first.has(key)) first.set(key, w); };
    const all = (type, w, traits) => {
      const art = UK.ENEMY_ART[type], def = UK.ENEMIES[type], mark = (art.marks || []).find((m) => traits && traits[m] && !def.traits[m]);
      add(mark ? `${type}:${mark}` : type, w);
      if (art.others) add(`${type}:other`, w);
      if (type === 'outage') for (const m of art.marks) add(`outage:${m}`, w);
      if (type === 'storm') all('squall', w);
      if (type === 'kraken') all('tentacle', w);
      for (const [child] of def.pops) all(child, w);
    };
    UK.WAVES.forEach((w, i) => w.groups.forEach((g) => all(g.type, i + 1, g.traits)));
    return [...first].map(([key, w]) => ({ key, first: w }));
  };

  // The picture an enemy shows now, and its shadow.
  UK.foePicture = (a, e, kit, dir, time) => {
    const { art } = kit;
    if (e.down > 0 && art.down) { const sprite = a.lying(kit, dir); return { sprite, shadow: kit.downShadow[dir] }; }
    const n = art.frames, cycle = art.stride ? e.dist / art.stride + e.id * 0.37 : time / art.seconds + e.id * 0.37;
    return { sprite: a.foe(kit, dir, Math.floor((cycle % 1) * n) % n), shadow: kit.shadows[dir] };
  };

  // A ring on the ground round its feet, dot by dot: a casing of paper and a fine row of ink dots, which a solid line of ink
  // overtakes as f goes from 0 to 1.
  function filling(g, x, y, r, f, show = 1) {
    const n = Math.round(r * 7), on = Math.round(n * UK.clamp(f, 0, 1)), spot = (i) => { const a = i / n * TAU - Math.PI / 2; return [Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r / 2)]; };
    g.globalAlpha = show; g.fillStyle = '#fff';
    for (let i = 0; i < n; i++) { const [a, b] = spot(i); g.fillRect(a - 2, b - 1, 5, 4); }
    g.fillStyle = '#000';
    for (let i = 0; i < n; i++) { const [a, b] = spot(i); if (i < on) g.fillRect(a - 1, b, 3, 2); else if (!(i % 5)) g.fillRect(a, b, 1, 1); }
    g.globalAlpha = 1;
  }

  // Under its feet: how soon a fallen one gets up, and how soon one that slips will.
  UK.foeUnder = (g, it) => {
    const e = it.enemy, r = 10 + e.def.size * 18;
    if (e.down > 0) filling(g, it.gx, it.gy, r, 1 - e.down / e.downFor, Math.min(1, (e.downFor - e.down) * 4, e.down * 4));
    if (e.traits.blinks && !e.down) {
      const f = (e.blink - (UK.BLINK.every - UK.BLINK.windup)) / UK.BLINK.windup;
      if (f > 0) filling(g, it.gx, it.gy, r, f, Math.min(1, f * 4));
    }
  };

  // What ails or serves an enemy, as pips over its head, in this order. Each says whether it holds now.
  const AILS = [
    ['slow', (e) => e.slow > 0 || e.auraSlow > 0], ['burn', (e) => e.burnTime > 0], ['mark', (e) => e.markTime > 0], ['stun', (e) => e.stun > 0 || e.gripTime > 0],
    ['sunder', (e) => e.sundered > 0], ['armor', (e) => (e.traits.armored || (e.type === 'outage' && e.phase === 2)) && e.sundered <= 0 && e.sinceHit < 2.5],
    ['curse', (e) => e.cursed > 0 && (e.traits.regen || e.shield > 0)], ['mend', (e) => e.traits.regen && e.cursed <= 0 && e.sinceHit > 1.4 && e.hp < e.maxHp],
    ['seen', (e) => e.traits.hidden && e.revealed > 0], ['prime', (e) => e.primed > 0],
  ];
  const ailing = new WeakMap(), GROW = 5, HOLD = 0.35;
  // A pip grows out of its foot and goes back the same way, a row of dots at a time, and the others make room as it does.
  // One that comes and goes faster than that (an aura's edge, a beam) stays: it is held a moment after it stops.
  UK.foePips = (g, it, dt) => {
    const e = it.enemy, pips = it.r.a.fx.pips;
    let s = ailing.get(e), any = false;
    for (let i = 0; i < AILS.length; i++) {
      const on = e.down <= 0 && AILS[i][1](e);
      if (on && !s) ailing.set(e, s = { f: new Float32Array(AILS.length), hold: new Float32Array(AILS.length), lift: -1 });
      if (!s) continue;
      s.hold[i] = on ? HOLD : s.hold[i] - dt;
      s.f[i] = UK.clamp(s.f[i] + (s.hold[i] > 0 ? dt : -dt) * GROW, 0, 1);
      if (s.f[i] > 0) any = true;
    }
    if (!any) return;
    // clear of the number or the bar, where there is one; else close over its head
    const t = it.kit.top, over = e.def.boss ? t + (e.def.layer ? 18 : 26) + (it.r.lifted.get(e) || 0) : e.traits.armored && e.def.size > 0.5 && e.hp < e.maxHp - 0.5 ? t + 15 : e.hp < e.maxHp * 0.6 ? t + 7 : it.sprite.oy - 3;
    s.lift = s.lift < 0 ? over : s.lift + (over - s.lift) * Math.min(1, dt * 5);
    let w = 0;
    for (let i = 0; i < AILS.length; i++) w += s.f[i] * (pips[AILS[i][0]].w - 1);
    let x = it.sx - w / 2;
    const y = Math.round(it.sy - s.lift);
    g.globalAlpha = it.near * (e.id % 3 && !e.def.boss ? 1 - it.r.crowd : 1);      // in a flood, one in three wears them for the rest
    for (let i = 0; i < AILS.length; i++) {
      const p = pips[AILS[i][0]], f = s.f[i], h = Math.round(p.h * f);
      if (h > 0) g.drawImage(p.img, p.x, p.y + p.h - h, p.w, h, Math.round(x + (f * (p.w - 1) - p.w) / 2), y - h, p.w, h);
      x += f * (p.w - 1);
    }
    g.globalAlpha = 1;
  };

  // Over it: a shield, as a pane of old glass that thins to dots as it is worn down. r.shields eases after what the sim says.
  UK.foeOver = (g, it, dt) => {
    const e = it.enemy, want = e.shield > 0 ? 0.45 + 0.55 * Math.min(1, e.shield / (e.shieldFull || 1)) : 0;
    const shown = it.r.shields.get(e.id) || 0, next = shown + (want - shown) * Math.min(1, dt * 6);
    if (next < 0.02) { if (shown) it.r.shields.delete(e.id); return; }
    it.r.shields.set(e.id, next);
    const h = Math.round(it.kit.top * 0.46 + 2), w = Math.round(8 + e.def.size * 16);
    g.globalAlpha = next * it.fade * (1 - it.r.crowd * 0.45); UK.blit(g, UK.shieldPane(it.r.a, w, h), it.sx, it.sy - h + 4); g.globalAlpha = 1;
  };

  // A shade of ink v of the way in, in cells of 4 x 4 dots that come in one after another. Tones go up in steps, so a shade
  // laid evenly would darken a quarter of the map in jumps, all of it in one frame each.
  const SHADE = 64;
  let shadeCanvas = null;
  function shade(g, v) {
    if (!shadeCanvas) { shadeCanvas = document.createElement('canvas'); shadeCanvas.width = shadeCanvas.height = SHADE; }
    const c = shadeCanvas.getContext('2d'), img = c.createImageData(SHADE, SHADE);
    for (let y = 0; y < SHADE; y++) for (let x = 0; x < SHADE; x++) img.data[(y * SHADE + x) * 4 + 3] = Math.round(43 * UK.clamp(v * 2 - UK.hash2(x >> 2, y >> 2, 17), 0, 1));
    c.putImageData(img, 0, 0);
    return g.createPattern(shadeCanvas, 'repeat');
  }

  // The quarter of the map the Eclipse has put out, easing in and out. r.gloom: one level for each quarter.
  UK.drawGloom = (g, r, sim, dt) => {
    const { W, H } = sim.map, d = sim.dark;
    for (let q = 0; q < 4; q++) {
      const want = d && d.qx === (q & 1) && d.qy === q >> 1 ? 1 : 0;
      const v = r.gloom[q] = UK.clamp(r.gloom[q] + UK.clamp(want - r.gloom[q], -dt / 3, dt / 3), 0, 1);
      if (v < 0.005) continue;
      g.fillStyle = v === 1 ? 'rgba(0,0,0,.17)' : shade(g, v);
      for (let k = 0; k < 4; k++) {
        const grow = 0.3 + k * 0.3, x0 = (q & 1 ? W / 2 : 0) - grow + 0.6, x1 = (q & 1 ? W : W / 2) + grow - 0.6, y0 = (q >> 1 ? H / 2 : 0) - grow + 0.6, y1 = (q >> 1 ? H : H / 2) + grow - 0.6, n = 14;
        g.beginPath();
        const at = (x, y) => { const p = UK.toScreen(x, y, r.t.heightAt(x, y)); g.lineTo(p.x, p.y); };
        for (let i = 0; i <= n; i++) at(x0 + (x1 - x0) * i / n, y0);
        for (let i = 1; i <= n; i++) at(x1, y0 + (y1 - y0) * i / n);
        for (let i = 1; i <= n; i++) at(x1 - (x1 - x0) * i / n, y1);
        for (let i = 1; i < n; i++) at(x0, y1 - (y1 - y0) * i / n);
        g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
    }
  };

  // A silenced tower: a heavy little cloud sits on it. f is 0 to 1, how far it has drooped.
  UK.drawHush = (r, g, x, y, f, time, id) => {
    const { fx } = r.a;
    g.globalAlpha = f;
    for (let i = 0; i < 4; i++) { const q = i * 1.6 + time * 0.5 + id; UK.blit(g, fx.ash[2 + (i & 1)], x + Math.cos(q) * 10, y + Math.sin(q) * 4 - i); }
    g.fillStyle = '#fff'; g.fillRect(Math.round(x) - 5, Math.round(y) - 4, 11, 3); g.fillRect(Math.round(x) - 3, Math.round(y) + 1, 7, 3);      // two bars, as on a muted bell
    g.globalAlpha = 1;
  };
})(globalThis.UK = globalThis.UK || {});
