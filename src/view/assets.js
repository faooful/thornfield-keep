// Draws every picture the game needs, a little at a time so the page can show progress, and keeps them.
(function (UK) {
  'use strict';

  const DIRS = 8, AIM_DIRS = 16, TAU = Math.PI * 2;

  UK.Assets = class {
    constructor() {
      this.atlas = new UK.Atlas();
      this.enemies = {}; this.towers = new Map(); this.units = new Map(); this.fx = {}; this.scenery = new Map();
      this.queue = [];      // pictures wanted soon; a few are drawn each frame
      this.foeQueue = [];   // the same, for enemies: [kit, direction, frame]
    }

    // A generator: each step does a few milliseconds of work and yields [how far along, what it is doing].
    *load(map) {
      yield [0.01, 'Surveying the hill'];
      const t = this.terrain = new UK.Terrain(map);
      t.buildHeights(); yield [0.12, 'Raising the cliffs'];
      t.cast(); yield [0.16, 'Painting the land'];
      for (let y = 0; y < t.h; y += 92) { t.paint(y, Math.min(t.h, y + 92)); yield [0.16 + 0.36 * (y / t.h), 'Painting the land']; }
      t.scatter(); yield [0.53, 'Planting the woods'];
      const items = this.items = UK.planScenery(map);
      for (let i = 0; i < items.length; i++) { const was = this.scenery.size; this.scenerySprite(items[i]); if (this.scenery.size !== was) yield [0.53 + 0.1 * (i / items.length), 'Planting the woods']; }
      for (const i of items) if (i.kind === 'bridge') t.stamp(UK.scenerySprite(i), i.x, i.y, t.deck - 0.08);
      for (const i of items) if (i.kind !== 'bridge') t.shadow(UK.scenerySprite(i).shadow, i.x, i.y, t.heightAt(i.x, i.y));
      yield [0.67, 'Laying the roads'];
      const canvas = this.ground = document.createElement('canvas');
      canvas.width = t.w; canvas.height = t.h;
      canvas.getContext('2d').putImageData(new ImageData(t.rgb, t.w, t.h), 0, 0);
      this.glints = this.findGlints(t); this.kerbs = this.cutKerbs(t);
      t.release();
      yield [0.69, 'Waking the raiders'];
      // the raiders of the first waves now; the others are drawn while the hill is being held
      const order = UK.enemyOrder(), soon = order.filter((k) => k.first <= 10);
      for (let k = 0; k < soon.length; k++) {
        const kit = this.kit(soon[k].key);
        for (let d = 0; d < DIRS; d++) { for (let f = 0; f < kit.art.frames; f++) this.foe(kit, d, f, true); yield [0.69 + 0.22 * ((k + d / DIRS) / soon.length), 'Waking the raiders']; }
      }
      for (const { key, first } of order) if (first > 10) this.ready(key);
      for (const type in UK.TOWERS) { this.tower(type, [0, 0, 0]); yield [0.93, 'Raising the towers']; }
      this.buildFx(); UK.drawMarks(this);
      yield [0.97, 'Lighting the braziers'];
      this.millwheel = Array.from({ length: 8 }, (_, i) => { const m = new UK.Mesh(); UK.PROPS.millwheel(m, null, (i / 8) * TAU / 6); return this.atlas.add(UK.renderMesh(m, { shadow: false })); });
      this.bannerFrames = Array.from({ length: 8 }, (_, i) => { const m = new UK.Mesh(); UK.PROPS.banner(m, null, (i / 8) * TAU); return this.atlas.add(UK.renderMesh(m, {})); });
      yield [1, 'Opening the gate'];
    }

    scenerySprite(item) {
      const raw = UK.scenerySprite(item);
      let s = this.scenery.get(raw.key);
      if (!s) { s = this.atlas.add(raw); this.scenery.set(raw.key, s); }
      return s;
    }

    // The near edge of the road, as painted, a tile at a time: [{ x, y, depth, sprite }]. Drawn again before the feet of a big
    // crowd, so that where the road runs stays plain.
    cutKerbs(t) {
      const tiles = new Map();
      for (let i = 0; i < t.kerb.length; i += 4) { const key = `${Math.floor(t.kerb[i + 2])},${Math.floor(t.kerb[i + 3])}`; let l = tiles.get(key); if (!l) tiles.set(key, l = []); l.push(i); }
      return [...tiles.values()].map((l) => {
        const xs = l.map((i) => t.kerb[i]), ys = l.map((i) => t.kerb[i + 1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 3, h = Math.max(...ys) - y0 + 3, data = new Uint8ClampedArray(w * h * 4), put = (x, y, v) => { const k = (y * w + x) * 4; UK.INK.put(data, k, v); data[k + 3] = 255; };
        for (let n = 0; n < l.length; n++) for (let o = -1; o <= 1; o++) put(xs[n] - x0 + 1, ys[n] - y0 + 1 + o, 255);
        for (let n = 0; n < l.length; n++) put(xs[n] - x0 + 1, ys[n] - y0 + 1, 0);
        const depth = l.reduce((m, i) => m + t.kerb[i + 2] + t.kerb[i + 3], 0) / l.length;
        return { x: x0 - 1 + t.x0, y: y0 - 1 + t.y0, depth, kerb: this.atlas.add({ w, h, ox: 0, oy: 0, data, inked: true }) };
      });
    }
    findGlints(t) {
      const rng = new UK.Rng(5), list = [];
      for (let i = 0; i < 60000 && list.length < 420; i++) {
        const x = rng.int(t.w - 16), y = rng.int(t.h);
        if (t.wetMask[y * t.w + x] && t.wetMask[y * t.w + x + 14]) list.push({ x: x + t.x0, y: y + t.y0, w: 5 + rng.int(10), t: rng.next() * 6, d: 4 + rng.next() * 4 });
      }
      return list;
    }

    // ---- towers: the building for a set of upgrades, and its moving part from any side ----
    tower(type, tiers) {
      const key = `${type}:${tiers.join('')}`;
      let s = this.towers.get(key);
      if (s) return s;
      const art = UK.TOWER_ART[type], m = new UK.Mesh();
      art.build(m, tiers);
      const sp = UK.renderMesh(m, { shadow: true, split: true, side: 'tower', casing: 1 });
      s = { key, art, tiers: tiers.slice(), base: this.atlas.add(sp), front: sp.front ? this.atlas.add(sp, sp.front) : null, shadow: this.atlas.addShadow(sp.shadow, 0.7), height: art.height(tiers), parts: new Map(), last: null };
      this.towers.set(key, s);
      this.part(s, 0, 0, true);
      // warm up the rest at leisure so nothing is missing mid-battle
      const dirs = art.aims ? AIM_DIRS : 1;
      for (let f = 0; f < art.frames; f++) for (let d = 0; d < dirs; d++) this.queue.push([s, d, f]);
      return s;
    }
    part(s, dir, frame, now) {
      const k = dir * 64 + frame;
      let p = s.parts.get(k);
      if (p) return (s.last = p);
      if (!now) { this.queue.unshift([s, dir, frame]); return s.parts.get(dir * 64) || s.last; }
      const m = new UK.Mesh(), art = s.art;
      art.part(m, s.tiers, frame / art.frames);
      p = this.atlas.add(UK.renderMesh(m, { turn: art.aims ? dir * TAU / AIM_DIRS : 0, ground: false, side: 'tower', thin: true }));
      s.parts.set(k, p); s.last = p;
      return p;
    }
    // ---- enemies: a kit per kind, named type, type:mark (a trait that shows) or type:other (the second twin) ----
    kit(key) {
      let k = this.enemies[key];
      if (k) return k;
      const [type, mark] = key.split(':'), art = UK.ENEMY_ART[type];
      k = { key, type, art, marks: mark && mark !== 'other' ? { [mark]: true } : {}, other: mark === 'other', frames: Array.from({ length: DIRS }, () => []), shadows: [], down: [], downShadow: [], last: null, top: 0, w: 0, queued: false, wanted: new Set() };
      return (this.enemies[key] = k);
    }
    // One picture of it. If it is not drawn yet: the nearest that is, and this one soon.
    foe(kit, dir, frame, now) {
      const s = kit.frames[dir][frame];
      if (s) return s;
      if (!now) {
        const w = dir * 64 + frame;
        if (!kit.wanted.has(w)) { kit.wanted.add(w); this.foeQueue.unshift([kit, dir, frame]); }
        const row = kit.frames[dir];
        for (let i = 1; i < kit.art.frames; i++) { const near = row[(frame + i) % kit.art.frames]; if (near) return near; }
        if (kit.last && !kit.art.lazy) return kit.last;
      }
      const m = new UK.Mesh();
      kit.art.build(m, frame / kit.art.frames, kit.marks, kit.other);
      const first = !kit.shadows[dir], sp = UK.renderMesh(m, { turn: dir * TAU / DIRS, shadow: first, ...kit.art.render, side: 'foe' }), made = this.atlas.add(sp);
      kit.frames[dir][frame] = kit.last = made;
      if (first) kit.shadows[dir] = this.atlas.addShadow(sp.shadow, 0.25);
      kit.top = Math.max(kit.top, made.oy); kit.w = Math.max(kit.w, made.w);
      return made;
    }
    lying(kit, dir) {
      if (!kit.down[dir]) {
        const m = new UK.Mesh(); kit.art.down(m, kit.other);
        const sp = UK.renderMesh(m, { turn: dir * TAU / DIRS, shadow: true, side: 'foe' });
        kit.down[dir] = this.atlas.add(sp); kit.downShadow[dir] = this.atlas.addShadow(sp.shadow, 0.25);
      }
      return kit.down[dir];
    }
    // Put all of a kind's pictures in the queue, once.
    ready(key) {
      const kit = this.kit(key);
      if (kit.queued) return;
      kit.queued = true;
      if (!kit.art.lazy) for (let f = 0; f < kit.art.frames; f++) for (let d = 0; d < DIRS; d++) this.foeQueue.push([kit, d, f]);
    }
    kitOf(e) { return this.kit(UK.kitKey(e)); }

    // A tower drawn small for the build menu: all of it, or all but the foot of a tall one, with a lighter line.
    icon(type, w, h, least = 0.74) {
      const art = UK.TOWER_ART[type], tiers = [0, 0, 0], draw = (scale) => {
        const m = new UK.Mesh(); art.build(m, tiers);
        m.at(0, 0, art.height(tiers), () => { if (art.aims) m.turn(Math.PI / 2); m.inFront(() => art.part(m, tiers, 0)); });
        return UK.renderMesh(m, { side: 'tower', thin: true, scale });
      };
      const full = draw(1);
      return draw(UK.clamp(Math.min((w - 3) / (full.w - 9), (h - 3) / (full.h - 9)), least, 1));
    }

    // One of the keep's own, from a side, in one of its poses. Until a picture is drawn, the nearest one stands in.
    unit(kind, dir, frame, now) {
      let s = this.units.get(kind);
      if (!s) {
        s = { kind, parts: new Map(), shadows: new Map(), top: 0 };
        this.units.set(kind, s);
        for (let f = 0; f < UK.UNIT_FRAMES; f++) for (let d = 0; d < DIRS; d++) this.queue.push([s, d, f]);
        now = true;
      }
      const k = dir * 64 + frame;
      let p = s.parts.get(k);
      if (p) return p;
      if (!now) { this.queue.unshift([s, dir, frame]); return s.parts.get(dir * 64) || s.parts.values().next().value; }
      const m = new UK.Mesh();
      UK.UNIT_ART[kind].build(m, frame, kind);
      const sp = UK.renderMesh(m, { turn: dir * TAU / DIRS, shadow: frame === 0, side: 'unit' });
      p = this.atlas.add(sp); s.parts.set(k, p); s.top = Math.max(s.top, p.oy);
      if (frame === 0) s.shadows.set(dir, this.atlas.addShadow(sp.shadow, 0.7));
      return p;
    }
    // Draw waiting pictures for up to ms milliseconds. While a wave is on (busy), enemies not asked for yet wait their turn.
    work(ms = 3, busy = false) {
      const until = performance.now() + ms;
      while (this.queue.length && performance.now() < until) {
        const [s, d, f] = this.queue.shift();
        if (s.parts.has(d * 64 + f)) continue;
        if (s.kind) this.unit(s.kind, d, f, true); else this.part(s, d, f, true);
      }
      if (busy && (this.turn = (this.turn || 0) + 1) % 4) return;
      while (this.foeQueue.length && performance.now() < until) {
        const [kit, d, f] = this.foeQueue.shift();
        if (!kit.frames[d][f]) this.foe(kit, d, f, true);
      }
    }
    aimDir(angle) { return ((Math.round(angle / TAU * AIM_DIRS) % AIM_DIRS) + AIM_DIRS) % AIM_DIRS; }
    walkDir(hx, hy) { return ((Math.round(Math.atan2(hy, hx) / TAU * DIRS) % DIRS) + DIRS) % DIRS; }

    // ---- small things: puffs, shots, coins, marks on the ground, all in tones ----
    buildFx() {
      const { noise, INK } = UK, fx = this.fx, TAU2 = TAU;
      // paint(x, y, px, py), x and y from -1 to 1 across it: [share of ink, opacity from 0 to 1] or nothing
      const picture = (w, h, paint) => {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const p = paint((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2), x, y);
          if (!p) continue;
          const k = (y * w + x) * 4; INK.put(data, k, INK.tone(p[0])); data[k + 3] = (p[1] === undefined ? 1 : p[1]) * 255;
        }
        return { w, h, ox: w >> 1, oy: h >> 1, data, inked: true };
      };
      // a line of one tone round what is drawn (a keyline), on a picture grown by pad on each side
      const keyline = (sp, v, pad = 2) => {
        const w = sp.w + pad * 2, h = sp.h + pad * 2, o = new Uint8ClampedArray(w * h * 4), add = [];
        for (let y = 0; y < sp.h; y++) o.set(sp.data.subarray(y * sp.w * 4, (y + 1) * sp.w * 4), ((y + pad) * w + pad) * 4);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4; if (!o[i + 3] && (o[i - 1] || o[i + 7] || o[i - w * 4 + 3] || o[i + w * 4 + 3])) add.push(i); }
        for (const i of add) { INK.put(o, i, v); o[i + 3] = 255; }
        return { w, h, ox: sp.ox + pad, oy: sp.oy + pad, data: o, inked: true };
      };
      const add = (sp) => this.atlas.add(sp);
      fx.scorch = add(picture(64, 32, (x, y, px, py) => { const r = Math.hypot(x, y) + (noise(px * 0.3, py * 0.4) - 0.5) * 0.7; return r < 0.4 ? [0.75] : r < 0.8 ? [0.5] : null; }));
      fx.puddle = add(picture(40, 20, (x, y, px, py) => { const r = Math.hypot(x, y) + (noise(px * 0.2 + 5, py * 0.3) - 0.5) * 0.5; return r < 0.6 ? [0.5] : r < 0.72 ? [1] : null; }));
      // coins: paper with an ink keyline, turning
      fx.coin = Array.from({ length: 6 }, (_, i) => { const w = Math.abs(Math.cos(i / 6 * Math.PI)) * 0.8 + 0.2; return add(keyline(picture(7, 7, (x, y) => (Math.hypot(x / w, y) < 0.95 ? [0] : null)), 0)); });
      // shots and logs: solid things with a paper keyline
      const mesh = (build, opts) => { const m = new UK.Mesh(); build(m); return add(keyline(UK.renderMesh(m, opts), 255)); };
      fx.log = Array.from({ length: 8 }, (_, i) => mesh((m) => { const a = i / 8 * Math.PI; m.limb([-Math.cos(a) * 0.2, -Math.sin(a) * 0.2, 0.06], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.1], 0.06, 0.06, 'bark', 7); m.ball(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.1, 0.05, 0.05, 0.05, 'hay', 7); }, { ground: false }));
      fx.rally = Array.from({ length: 8 }, (_, i) => { const m = new UK.Mesh(); m.piece(() => m.drum(0, 0, 0, 0.1, 0.08, 0.07, 'kPaper', 12)); m.limb([0, 0, 0], [0, 0, 0.84], 0.034, 0.034, 'kStroke', 5); m.push().move(0, 0, 0.8).turn(-Math.PI / 4).move(0.15, 0, 0).cloth(0.34, 0.24, 'kFlag', (u) => Math.sin(u * 5 - i / 8 * TAU2) * 0.06 * u).pop(); return add(keyline(UK.renderMesh(m, { side: 'unit' }), 255)); });
      UK.drawShots(this, { picture, keyline, add, mesh });      // what towers throw, and what stands for their glows (src/art/shots.js)
    }
  };
})(globalThis.UK = globalThis.UK || {});
