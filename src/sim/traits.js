// Traits: what makes one enemy play differently from another. The engine calls whichever hooks a trait has, so a new trait
// is a new entry here and nothing else. `v` is the trait's value from the enemy's data (true, or a number).
//   init(e, v, sim)        when it appears
//   speed(e, v)            multiplies its walking speed
//   update(e, v, sim, dt)  every tick
//   damage(e, v, hit)      multiplies damage about to land; hit is { dmg, dtype }
//   popped(e, v, sim, tower) its last layer of health is gone; return true to keep it alive
//   lie(e, v, sim)         every tick while it is down (see sim.fall), when nothing can touch it
//   gone(e, v, sim)        it popped for good or reached the gate
//   children(e, v, list)   changes what comes out of it; list is [[type, count], ...]
//   targetable(e, v, tower) return false to keep a tower from aiming at it
(function (UK) {
  'use strict';

  UK.TRAITS = {
    hidden: {
      label: 'Hidden',
      targetable: (e, v, tower) => tower.stats.detect || e.revealed > 0,
    },
    armored: {
      label: 'Armored',
      damage: (e, v, hit) => {
        if (e.sundered > 0) return 1;
        const through = UK.DAMAGE[hit.dtype].armored;
        return through === undefined ? 1 : through;
      },
    },
    regen: {
      label: 'Regenerates',
      update: (e, v, sim, dt) => {
        if (e.sinceHit > 1.4 && e.cursed <= 0 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + v * dt);
      },
    },
    // A head start: quick until something lands on it, then it settles to its own pace.
    fast: {
      label: 'Fast',
      init: (e) => { e.rush = 1; },
      update: (e, v, sim, dt) => { if (e.sinceHit < 90) e.rush = Math.max(0, e.rush - dt * 2.5); },
      speed: (e, v) => 1 + ((v === true ? 1.5 : v) - 1) * e.rush,
    },
    // Comes apart sideways: its children scatter over the road instead of following in line.
    splitting: {
      label: 'Splits',
      children: (e, v, list) => { e.scatter = 0.9; return list; },
    },
    // Gets up once, after v seconds on the ground, with half its health.
    revives: {
      label: 'Gets up',
      popped: (e, v, sim, tower) => { if (e.risen) return false; sim.fall(e, 'revives', v, tower); return true; },
      lie: (e, v, sim) => { if (e.down <= 0) sim.rise(e, 0.5); },
    },
    // One of a pair (a wave's pack of two). Felled alone it lies for v seconds; if its twin still stands then, it gets up
    // with half its health. Felling the second, or losing it at the gate, finishes the first.
    twin: {
      label: 'Twin',
      popped: (e, v, sim, tower) => {
        const o = e.twin;
        if (e.over || !o || o.dead) return false;
        if (o.down > 0) { e.over = o.over = true; sim.pop(o, o.downBy); return false; }
        sim.fall(e, 'twin', v, tower);
        return true;
      },
      lie: (e, v, sim) => {
        if (e.twin.dead) { e.over = true; sim.pop(e, e.downBy); } else if (e.down <= 0) sim.rise(e, 0.5);
      },
    },
    // Slips v tiles up the road every 3 s, after 0.6 s of visibly gathering itself. It slides there: nothing jumps.
    blinks: {
      label: 'Slips ahead',
      init: (e) => { e.blink = e.id * 0.37 % 1.2; e.slip = 0; },
      update: (e, v, sim, dt) => {
        if (e.stun > 0 || e.knock > 0) return;
        if (e.slip > 0) { const go = Math.min(e.slip, dt * v / BLINK.slide); e.slip -= go; e.dist += go; return; }
        e.blink += dt;
        if (e.blink >= BLINK.every) { e.blink = 0; e.slip = v; sim.emit('slip', { x: e.x, y: e.y, enemy: e }); }
      },
      speed: (e) => (e.blink > BLINK.every - BLINK.windup ? 0.5 : 1),
    },
    // Every few seconds wraps the allies near it in a shield that takes the next hits for them. It grows with their health.
    shields: {
      label: 'Shields others',
      init: (e, v) => { e.racket = v.every * 0.6; },
      update: (e, v, sim, dt) => {
        e.racket += dt;
        if (e.racket < v.every || e.stun > 0) return;
        e.racket = 0;
        // once everyone has moved: until then the buckets are only half filled
        sim.later.push(() => {
          const amount = v.amount * sim.health(e.wave);
          let any = false;
          sim.near(e.x, e.y, v.reach, (o) => { if (o !== e && !o.def.boss && !o.traits.shields) { o.shield = Math.max(o.shield, amount); o.shieldFull = amount; any = true; } });
          if (any) sim.emit('shield', { x: e.x, y: e.y, enemy: e, r: v.reach });
        });
      },
    },
    // Gains v.rate of its base health a second, until it has v.cap times as much.
    interest: {
      label: 'Accrues',
      init: (e) => { e.principal = e.maxHp; },
      update: (e, v, sim, dt) => {
        const more = Math.min(e.principal * v.rate * dt, e.principal * v.cap - e.maxHp);
        if (more > 0) { e.maxHp += more; e.hp += more; }
      },
    },
    // Set beside def.boss, so that the dispatch can say so. What a boss shrugs off is in sim.hit.
    boss: { label: 'Boss' },
  };
  const BLINK = UK.BLINK = { every: 3, windup: 0.6, slide: 0.28 };
})(globalThis.UK = globalThis.UK || {});
