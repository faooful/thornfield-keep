// Everything that only lives for a moment: dust, smoke, sparks, coins, marks on the ground, floating numbers. Turns the
// sim's events into pictures. Nothing here flashes: effects swell and fade, and none covers much of the screen.
(function (UK) {
  'use strict';

  const MAX = 700;

  UK.Fx = class {
    constructor(assets) { this.a = assets; this.rng = new UK.Rng(99); this.clear(); }
    clear() { this.time = 0; this.signed = new WeakMap(); this.hushes = []; this.falls = []; this.parts = []; this.decals = []; this.texts = []; this.arcs = []; this.rings = []; }

    z(x, y) { return this.a.terrain.heightAt(x, y); }
    add(p) { if (this.parts.length < MAX) this.parts.push({ t: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, ...p }); }

    puff(x, y, z, frames, n, spread, opts = {}) {
      const r = this.rng;
      n = Math.max(1, Math.round(n * UK.clamp(1.2 - this.parts.length / 260, 0.25, 1)));      // under heavy fire each raises less dust, so what is being hit still shows
      for (let i = 0; i < n; i++) {
        const a = r.next() * Math.PI * 2, v = r.range(0.2, 1) * spread;
        this.add({ kind: 'puff', frames, x, y, z: z + r.range(0, 0.15), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: r.range(0.1, 0.5) * (opts.rise || 1), drag: 2.4, life: r.range(0.5, 0.95) * (opts.life || 1), size: r.range(0, 1.4) + (opts.size || 0) });
      }
    }
    bits(x, y, z, ramp, n, speed) {
      const r = this.rng;
      for (let i = 0; i < n; i++) {
        const a = r.next() * Math.PI * 2, v = r.range(0.3, 1) * speed;
        this.add({ kind: 'bit', color: UK.css(ramp, 3 + r.int(4)), x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: r.range(1, 2.6) * Math.sqrt(speed), g: 7, life: r.range(0.35, 0.7), w: 1 + r.int(2) });
      }
    }
    // Drops of ink, which is what a raider breaks into.
    spatter(x, y, z, n, speed) {
      const r = this.rng;
      for (let i = 0; i < n; i++) { const a = r.next() * Math.PI * 2, v = r.range(0.3, 1) * speed; this.add({ kind: 'bit', sprite: this.a.fx.drops[r.int(3)], x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: r.range(1, 2.6) * Math.sqrt(speed), g: 7, life: r.range(0.4, 0.8) }); }
    }
    // The sign of a blow. One enemy shows one at a time, so that what is hit many times a second does not flicker.
    sign(e, z, kind) {
      if (this.time < (this.signed.get(e.enemy) || 0)) return;
      this.signed.set(e.enemy, this.time + 0.5);
      this.add({ kind: 'sign', sprite: this.a.fx.signs[kind], x: e.x + this.rng.range(-0.12, 0.12), y: e.y + this.rng.range(-0.12, 0.12), z, vz: 0.45, drag: 1.5, life: 0.5 });
    }
    decal(kind, x, y, life) {
      if (this.decals.length > 60) this.decals.shift();
      this.decals.push({ sprite: this.a.fx[kind], x, y, z: this.z(x, y), t: 0, life });
    }
    text(x, y, z, str, color) { if (this.texts.length < 40) this.texts.push({ x, y, z, str, color, t: 0, life: 1.1 }); }

    // A boss comes down: it goes on for a while, in smoke and gold, over the spot it stood on.
    fell(e, art, z) {
      const { def } = e.enemy;
      this.falls.push({ x: e.x, y: e.y, z, r: def.size, puff: this.a.fx[art.puff], bits: art.bits, t: 0, life: def.size > 0.9 ? 2.4 : 1.2, due: 0 });
      this.text(e.x, e.y, z + 1.6, `+${e.gold}`, UK.css('gold', 5)); this.decal('scorch', e.x, e.y, 14);
      for (let i = 0; i < 8; i++) this.add({ kind: 'coin', x: e.x + this.rng.range(-0.6, 0.6), y: e.y + this.rng.range(-0.6, 0.6), z: z + 0.4, vz: this.rng.range(1.8, 3.4), vx: this.rng.range(-0.5, 0.5), vy: this.rng.range(-0.5, 0.5), g: 5, life: 1.1 });
    }

    // One thing that happened in the sim.
    event(e, sim) {
      const fx = this.a.fx;
      switch (e.type) {
        case 'hit': {
          const z = this.z(e.x, e.y) + (e.enemy.def.hover || 0) + e.enemy.def.size * 0.8;
          // what hit it, by its shape (UK.drawMarks), and a speck or two knocked off
          this.sign(e, z, e.blocked ? 'blocked' : e.dtype === 'blast' ? 'heavy' : e.dtype);
          if (e.dtype !== 'fire') this.bits(e.x, e.y, z, e.blocked ? 'iron' : UK.ENEMY_ART[e.enemy.type].bits, 1, 0.8);
          break;
        }
        case 'pop': {
          const { enemy } = e, art = UK.ENEMY_ART[enemy.type], z = this.z(e.x, e.y) + (enemy.def.hover || 0) + 0.2, big = enemy.def.size;
          if (enemy.def.boss) { this.fell(e, art, z); break; }
          this.puff(e.x, e.y, z, fx[art.puff], 3 + Math.round(big * 6), 0.5 + big, { size: big * 2.4 });
          this.spatter(e.x, e.y, z + 0.1, 3 + Math.round(big * 8), 1 + big);
          if (enemy.def.pops.length) this.puff(e.x, e.y, z - 0.1, fx.dust, 3 + Math.round(big * 4), 1.2 + big, { size: 1, rise: 0.4, life: 0.8 });      // a layer gone: a ring of dust, and what was inside
          if (art.decal) this.decal(art.decal, e.x, e.y, 7);
          if (enemy.def.gold > 3 || this.rng.next() < 0.4) this.add({ kind: 'coin', x: e.x, y: e.y, z: z + 0.2, vz: 2.2, g: 5, life: 0.75 });
          if (e.gold + (enemy.bonus || 0) >= 12) this.text(e.x, e.y, z + 0.7, `+${e.gold + (enemy.bonus || 0)}`, UK.css('gold', 5));
          break;
        }
        case 'fall': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.1, fx.dust, 4, 0.7, { size: 0.6, rise: 0.5 }); break;
        case 'rise': this.puff(e.x, e.y, this.z(e.x, e.y), fx.dust, 5, 0.6, { size: 0.4 }); this.bits(e.x, e.y, this.z(e.x, e.y) + 0.1, 'ochre', 4, 0.8); break;
        case 'slip': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.2, fx.mist, 3, 0.4, { size: 0.5 }); this.bits(e.x, e.y, this.z(e.x, e.y) + 0.5, 'bone', 5, 0.7); break;
        case 'shield': this.rings.push({ x: e.x, y: e.y, z: this.z(e.x, e.y), r: e.r, t: 0, life: 0.9, color: 'iron' }); break;
        case 'silence': this.hushes.push({ x: e.x, y: e.y, z: this.z(e.x, e.y) + e.enemy.def.hover + 0.4, x2: e.tower.x, y2: e.tower.y, z2: this.z(e.tower.x, e.tower.y) + 1.6, t: 0, life: 0.9 }); break;
        case 'shed': this.puff(e.x, e.y, this.z(e.x, e.y) + (e.enemy.def.hover || 0.8) * 0.7, fx.smoke, 7, 1, { size: 1.6 }); break;
        case 'part': this.puff(e.x, e.y, this.z(e.x, e.y) + e.enemy.def.hover + 0.3, fx.smoke, 22, 1.6, { size: 2.6, life: 1.5 }); this.bits(e.x, e.y, this.z(e.x, e.y) + e.enemy.def.hover + 0.5, 'gold', 18, 1.6); break;
        case 'phase': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.2, fx.dust, 18, 1.8, { size: 2, life: 1.4 }); this.bits(e.x, e.y, this.z(e.x, e.y) + 1.2, e.phase === 3 ? 'fire' : 'iron', 26, 1.8); this.rings.push({ x: e.x, y: e.y, z: 0, r: 1.8, t: 0, life: 1.1, color: e.phase === 3 ? 'fire' : 'iron' }); break;
        case 'settle': case 'sink': this.puff(e.x, e.y, this.z(e.x, e.y), fx.mist, 14, 1.4, { size: 2, life: 1.2 }); break;
        case 'boom': {
          const z = this.z(e.x, e.y), n = e.shard ? 3 : 6;
          this.puff(e.x, e.y, z, fx.dust, n, 1.5 * e.r, { size: 1.5 * e.r, life: 1.1 });
          if (e.burn) this.puff(e.x, e.y, z + 0.1, fx.fire, e.shard ? 2 : 5, 0.9 * e.r, { size: e.r, rise: 1.6 });
          this.puff(e.x, e.y, z + 0.25, fx.smoke, e.shard ? 1 : 2, 0.5, { size: 2, life: 1.6, rise: 1.6 });
          this.bits(e.x, e.y, z + 0.1, 'ochre', e.shard ? 5 : 12, 2);
          this.decal('scorch', e.x, e.y, 9);
          this.rings.push({ x: e.x, y: e.y, z, r: e.r, t: 0, life: 0.4, color: 'bone' });
          break;
        }
        case 'burst': {
          const z = this.z(e.x, e.y) + 0.3;
          this.puff(e.x, e.y, z, fx.arcane, 3, 0.6, { life: 0.8, size: e.r ? 1.5 : 0 });
          if (e.r) this.rings.push({ x: e.x, y: e.y, z: z - 0.3, r: e.r, t: 0, life: 0.5, color: 'purple' });
          break;
        }
        case 'toll': {
          const z = this.z(e.x, e.y), s = e.tower.stats, color = s.share ? 'oxblood' : 'gold';
          for (const k of [0.45, 0.75, 1]) this.rings.push({ x: e.x, y: e.y, z, r: e.r * k, t: 0, life: 0.7 + k * 0.6, color });
          break;
        }
        case 'crash': {
          const z = this.z(e.x, e.y) + 0.2;
          this.puff(e.x, e.y, z, fx.fire, 3, 0.8, { size: 1.2 }); this.puff(e.x, e.y, z + 0.1, fx.smoke, 1, 0.4, { size: 2, rise: 1.4 });
          this.rings.push({ x: e.x, y: e.y, z: z - 0.2, r: e.r, t: 0, life: 0.5, color: 'oxblood' });
          break;
        }
        case 'manDown': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.15, fx.dust, 5, 0.5, { size: 0.6 }); this.bits(e.x, e.y, this.z(e.x, e.y) + 0.3, 'iron', 5, 1); break;
        case 'muster': this.puff(e.tower.x + 0.35, e.tower.y + 0.35, this.z(e.tower.x, e.tower.y), fx.dust, 3, 0.4); break;
        case 'rally': this.rings.push({ x: e.x, y: e.y, z: this.z(e.x, e.y), r: 0.9, t: 0, life: 0.8, color: 'purple' }); break;
        case 'tithe': this.text(e.tower.x, e.tower.y, this.z(e.tower.x, e.tower.y) + 1.5, `+${e.gold}`, UK.css('gold', 5)); this.add({ kind: 'coin', x: e.tower.x, y: e.tower.y, z: this.z(e.tower.x, e.tower.y) + 1.2, vz: 2, g: 5, life: 0.8 }); break;
        case 'flood': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.1, fx.foam, 10, 1.2, { size: 1.6 }); break;
        case 'stab': if (e.unit.kind === 'knight') this.bits(e.x, e.y, this.z(e.x, e.y) + 0.35, 'bone', 2, 0.9); break;
        case 'bite': if (e.unit.kind === 'alpha' || e.unit.kind === 'prime') this.bits(e.x, e.y, this.z(e.x, e.y) + 0.3, 'gold', 2, 1); break;
        case 'chain': this.arcs.push({ ...e, z: this.z(e.x, e.y) + 0.35, z2: this.z(e.x2, e.y2) + 0.35, t: 0, life: 0.4, bow: this.rng.range(0.12, 0.3) }); break;
        case 'fizzle': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.4, fx.arcane, 2, 0.3, { life: 0.6 }); break;
        case 'place': this.puff(e.tower.x, e.tower.y, this.z(e.tower.x, e.tower.y), fx.dust, 12, 1.1, { size: 1 }); break;
        case 'upgrade': {
          const { x, y } = e.tower, z = this.z(x, y);
          for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; this.add({ kind: 'bit', color: UK.css('gold', 4 + (i % 3)), x: x + Math.cos(a) * 0.5, y: y + Math.sin(a) * 0.5, z: z + 0.1, vz: this.rng.range(0.8, 1.9), life: this.rng.range(0.7, 1.2), w: 2 }); }
          this.rings.push({ x, y, z, r: 0.75, t: 0, life: 0.7, color: 'gold' });
          break;
        }
        case 'sell': this.puff(e.tower.x, e.tower.y, this.z(e.tower.x, e.tower.y) + 0.3, fx.dust, 14, 1, { size: 2 }); this.text(e.tower.x, e.tower.y, this.z(e.tower.x, e.tower.y) + 1, `+${e.gold}`, UK.css('gold', 5)); break;
        case 'leak': this.puff(e.x, e.y, this.z(e.x, e.y) + 0.3, fx.smoke, 5, 0.6, { size: 1 }); this.text(e.x, e.y, this.z(e.x, e.y) + 1.1, `-${e.cost} Morale`, UK.css('oxblood', 6)); break;
        case 'wave': if (e.early) this.text(sim.map.def.keep[0] + 2.4, sim.map.def.keep[1] + 0.5, this.z(7, 5) + 2.2, `+${e.early} for calling early`, UK.css('gold', 5)); break;
        case 'waveEnd': this.text(sim.map.def.keep[0] + 2.4, sim.map.def.keep[1] + 0.5, this.z(7, 5) + 2.2, `+${e.bonus} gold`, UK.css('gold', 5)); break;
      }
    }
    ember(x, y, z) { const r = this.rng; this.add({ kind: 'sign', sprite: this.a.fx.ember[r.int(2)], x: x + r.range(-0.15, 0.15), y: y + r.range(-0.15, 0.15), z, vz: r.range(0.5, 1.1), vx: r.range(-0.1, 0.2), life: r.range(0.4, 0.8) }); }

    // Things that keep happening while the sim stands still between events: fires, hexes, tracks.
    ambient(sim, dt) {
      const r = this.rng;
      for (const z of sim.zones) if (r.next() < dt * 26) {
        const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * z.r, x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d, h = this.z(x, y);
        if (r.next() < 0.4) this.add({ kind: 'puff', frames: this.a.fx.fire, x, y, z: h + 0.05, vz: 0.7, life: r.range(0.5, 0.9), size: r.range(0, 1.6) });
        else this.ember(x, y, h + 0.1);
      }
      for (const f of sim.floods) if (!f.twin && r.next() < dt * 40) { const o = r.range(-0.5, 0.5); this.add({ kind: 'puff', frames: this.a.fx.foam, x: f.x - f.hy * o, y: f.y + f.hx * o, z: this.z(f.x, f.y) + 0.05, vz: 0.5, life: r.range(0.4, 0.8), size: r.range(0.5, 2) }); }
      for (const t of sim.towers) if (t.stats.attack === 'mill' && r.next() < dt * 5) {
        const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * t.stats.range, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
        this.add({ kind: 'bit', color: UK.css(t.stats.goldBoost >= 1 ? 'gold' : 'straw', 4 + r.int(3)), x, y, z: this.z(x, y) + r.range(0.3, 0.9), vx: 0.25, vy: -0.2, vz: -0.15, life: 1.6, w: 1 + r.int(2) });
      }
      for (const e of sim.enemies) {
        if (e.burnTime > 0 && r.next() < dt * 4) this.ember(e.x, e.y, this.z(e.x, e.y) + e.def.size);
        if (e.type === 'cold' && e.rush > 0.5 && r.next() < dt * 5) this.add({ kind: 'bit', color: UK.css('ghost', 6), x: e.x, y: e.y, z: this.z(e.x, e.y) + 0.2, vz: 0.1, life: 0.8, w: 2 });
        if ((e.type === 'cascade' || e.type === 'failing' || (e.type === 'outage' && e.phase === 3)) && r.next() < dt * (e.type === 'outage' ? 24 : 2.5)) this.ember(e.x, e.y, this.z(e.x, e.y) + e.def.size * 1.3);
        if ((e.type === 'storm' || e.type === 'squall') && r.next() < dt * 20) this.add({ kind: 'bit', color: UK.css('ghost', 4), x: e.x + r.range(-0.6, 0.6) * e.def.size, y: e.y + r.range(-0.6, 0.6) * e.def.size, z: this.z(e.x, e.y) + e.def.hover, vz: -1.2, g: 3, life: 0.6, w: 1 });
        if (e.type === 'kraken' && r.next() < dt * 8) { const q = r.next() * 6.3; this.add({ kind: 'bit', color: UK.css('water', 6), x: e.x + Math.cos(q) * 0.9, y: e.y + Math.sin(q) * 0.9, z: this.z(e.x, e.y) + 0.05, vz: r.range(0.3, 1), g: 3, life: 0.7, w: 2 }); }
        if (e.type === 'leak' && r.next() < dt * 1.4) this.add({ kind: 'bit', color: UK.css('slime', 3), x: e.x, y: e.y, z: this.z(e.x, e.y) + 0.06, life: 1.6, w: 3 });
      }
    }

    update(dt) {
      this.time += dt;
      for (const p of this.parts) {
        p.t += dt; p.vz -= p.g * dt;
        if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.kind === 'bit' && p.g) { const h = this.z(p.x, p.y); if (p.z < h) { p.z = h; p.vx *= 0.3; p.vy *= 0.3; p.vz = 0; } }
      }
      const keep = (o) => o.t < o.life;
      for (const o of this.falls) {
        o.due -= dt;
        if (o.due > 0) continue;
        o.due = 0.09;
        const r = this.rng, a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * o.r * 0.8, x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d;
        this.puff(x, y, o.z + r.range(-0.1, o.r * 1.2) * (1 - o.t / o.life), r.next() < 0.6 ? o.puff : this.a.fx.dust, 2, 0.5, { size: 2.2, life: 1.4 }); this.spatter(x, y, o.z + r.range(0, o.r), 3, 1.4);
      }
      this.parts = this.parts.filter(keep);
      for (const list of [this.decals, this.texts, this.arcs, this.rings, this.hushes, this.falls]) for (const o of list) o.t += dt;
      this.decals = this.decals.filter(keep); this.texts = this.texts.filter(keep); this.arcs = this.arcs.filter(keep); this.rings = this.rings.filter(keep); this.hushes = this.hushes.filter(keep); this.falls = this.falls.filter(keep);
    }
  };
})(globalThis.UK = globalThis.UK || {});
