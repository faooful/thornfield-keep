// The horde: every new trait, the three bosses, health growth, the early call, and the 40 waves as a whole.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const UK = require('./load.js');

const make = (opts = {}) => { const s = new UK.Sim({ seed: 1, ...opts }); s.gold = 1e6; s.wave = opts.wave || 1; s.state = 'wave'; s.groups = [{ type: 'null', n: 1, gap: 1, left: 1, wait: 1e9 }]; return s; };
const run = (s, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { s.step(); if (each) each(i); } };
const put = (s, type, dist, extra) => { const e = s.spawn(type, { route: 0, dist, lane: 0, ...extra }); s.enemies.push(e); s.born.length = 0; s.stepEnemies(); return e; };
const stats = (o) => ({ ...UK.STAT_DEFAULTS, ...o });
const kinds = (s) => s.enemies.filter((e) => !e.dead).map((e) => e.type).sort();

// ---- traits ----

test('Cold Start: half again as fast until something hits it, then it settles without a jolt', () => {
  const s = make(), a = put(s, 'cold', 10), b = put(s, 'cold', 10);
  run(s, 1); const fast = a.dist - 10;
  assert(Math.abs(fast - 1.5 * 1.5) < 0.08, `${fast}`);
  s.hit(a, 1, 'pierce');
  let last = a.pace, biggest = 0;
  run(s, 1, () => { biggest = Math.max(biggest, Math.abs(a.pace - last)); last = a.pace; });
  assert(biggest < 0.06, 'eases'); assert(Math.abs(a.pace - 1.5) < 1e-6); assert(b.pace > 2.2);
});

test('Zombie Process: gets up once, after two seconds in which nothing can touch it, with half its health', () => {
  const s = make(), e = put(s, 'zombie', 20), gold = s.gold, t = s.place('watchtower', 18, 14);
  s.gold = gold;
  s.hit(e, 999, 'heavy');
  assert(!e.dead && e.down > 0); assert.equal(s.gold, gold, 'no gold yet');
  assert.equal(s.hit(e, 999, 'heavy'), 0); assert.equal(s.targetable(e, t), false);
  const lay = e.dist; run(s, 1.9); assert.equal(e.dist, lay, 'lies still'); assert(e.down > 0);
  run(s, 0.2); assert.equal(e.down <= 0, true); assert.equal(e.hp, e.maxHp / 2);
  run(s, 1); assert(e.dist > lay + 0.5, 'walks on');
  s.hit(e, 999, 'heavy'); assert(e.dead); assert.equal(s.gold, gold + 12); assert.equal(s.pops, 1);
});

test('Race Condition: felled alone a twin gets up; felled together, or second, both are gone', () => {
  const pair = () => { const s = make(), a = put(s, 'race', 20), b = put(s, 'race', 20); a.twin = b; b.twin = a; return { s, a, b, gold: s.gold }; };
  let { s, a, b, gold } = pair();
  s.hit(a, 999, 'heavy'); run(s, 2.8); assert(a.down > 0); run(s, 0.3);
  assert(!a.dead && a.down <= 0); assert.equal(a.hp, a.maxHp / 2); assert.equal(s.gold, gold);
  ({ s, a, b, gold } = pair());
  s.hit(a, 999, 'heavy'); run(s, 1); s.hit(b, 999, 'heavy');
  assert(a.dead && b.dead); assert.equal(s.gold, gold + 28); assert.equal(s.pops, 2);
  ({ s, a, b, gold } = pair());
  s.hit(a, 999, 'heavy'); b.dist = s.map.routes[0].length - 0.01; run(s, 0.2);
  assert(b.dead && a.dead, 'a leaked twin does not leave its other behind'); assert.equal(s.gold, gold + 14);
  const lone = make(), only = put(lone, 'race', 20); lone.hit(only, 999, 'heavy'); assert(only.dead);
});

test('Race Condition twins march in pairs down the same road', () => {
  const s = new UK.Sim({ seed: 1, waves: [{ name: 'x', groups: [{ type: 'race', n: 6, gap: 1, at: 0, pack: 2 }] }] });
  s.startWave(); run(s, 5);
  assert.equal(s.enemies.length, 6);
  for (const e of s.enemies) { assert.equal(e.twin.twin, e); assert.equal(e.twin.route, e.route); assert.notEqual(e.lane, e.twin.lane); }
});

test('Config Drift: slips 1.2 tiles every 3 s after a wind-up, sliding all the way', () => {
  const s = make(), e = put(s, 'drift', 10);
  let biggest = 0, last = e.dist, slips = 0, wound = 0;
  run(s, 9, () => { biggest = Math.max(biggest, e.dist - last); last = e.dist; if (e.blink > UK.BLINK.every - UK.BLINK.windup) wound++; });
  slips = s.events.filter((x) => x.type === 'slip').length;
  assert(slips >= 2 && slips <= 3); assert(biggest < 0.12, `never jumps (${biggest})`); assert(wound >= slips * 34);
  assert(e.dist - 10 > 0.9 * 9 + slips * 0.7);
  const at = e.dist; s.hit(e, 0.1, 'magic', stats({ stun: 4 })); run(s, 3.5); assert(e.dist - at < 1e-6 || e.slip > 0, 'a held one does not slip');
});

test('Cascading Failure: three generations', () => {
  const s = make(), e = put(s, 'cascade', 30);
  assert.equal(UK.leakCost('cascade'), 13);
  s.hit(e, 999, 'heavy'); s.step(); assert.deepEqual(kinds(s), ['failing', 'failing', 'failing']);
  for (const c of [...s.enemies]) s.hit(c, 999, 'heavy');
  s.step(); assert.equal(s.enemies.length, 6); assert(s.enemies.every((x) => x.type === 'failed'));
  for (const c of [...s.enemies]) s.hit(c, 999, 'heavy');
  s.step(); assert.equal(s.enemies.length, 0); assert.equal(s.pops, 10);
});

test('Noisy Neighbor: shields those near it, not itself, and the shield takes the blow first', () => {
  const s = make(), n = put(s, 'noisy', 20), near = put(s, 'leak', 20.8), far = put(s, 'leak', 26);
  run(s, 4); assert.equal(near.shield, 15); assert.equal(far.shield, 0); assert.equal(n.shield, 0);
  const hp = near.hp; s.hit(near, 10, 'blast'); assert.equal(near.hp, hp); assert.equal(near.shield, 5);
  s.hit(near, 10, 'blast'); assert.equal(near.hp, hp - 5); assert.equal(near.shield, 0);
  run(s, 4.2); assert.equal(near.shield, 15, 'renewed, never more than one');
  const late = make({ wave: 30 }), m = put(late, 'noisy', 20), o = put(late, 'leak', 20.5); run(late, 2);
  assert(m && Math.abs(o.shield - 15 * UK.healthAt('normal', 30)) < 1e-6, 'it grows with their health');
});

test('Bog Behemoth: interest, up to double', () => {
  const s = make(), e = put(s, 'debt', 5); e.def = { ...e.def, speed: 0 };
  run(s, 10); assert(Math.abs(e.maxHp - 990) < 1 && Math.abs(e.hp - e.maxHp) < 1e-6);
  s.hit(e, 400, 'blast'); run(s, 120); assert.equal(Math.round(e.maxHp), 1800); assert.equal(Math.round(e.hp), 1400);
});

test('traits a wave gives: armor on a hound, regeneration on a golem, hidden on an ooze', () => {
  const s = make(), a = put(s, 'cold', 10, { traits: { armored: true } }), m = put(s, 'monolith', 10, { traits: { regen: 8 } }), h = put(s, 'leak', 10, { traits: { hidden: true } }), t = s.place('watchtower', 18, 14);
  const hp = a.hp; s.hit(a, 10, 'pierce'); assert.equal(a.hp, hp - 1);
  s.hit(m, 50, 'blast'); const low = m.hp; run(s, 3); assert(m.hp > low + 8);
  assert.equal(s.targetable(h, t), false); assert.equal(UK.ENEMIES.leak.traits.hidden, undefined);
});

// ---- bosses ----

test('bosses shrug off pushes, holds and executions, and slows count half', () => {
  const s = make(), e = put(s, 'outage', 20);
  s.hit(e, 1, 'blast', stats({ stun: 5, knock: 3, slow: 0.5, slowTime: 9 }));
  assert.equal(e.stun <= 0, true); assert.equal(e.knock, 0); assert.equal(e.slow, 0.25);
  e.hp = e.maxHp * 0.05; s.hit(e, 1, 'magic', stats({ execute: 0.15 })); assert(!e.dead);
});

test('a boss at the gate ends the run, on any difficulty', () => {
  for (const difficulty in UK.DIFFICULTY) { const s = make({ difficulty }); put(s, 'storm', s.map.routes[0].length - 0.01); run(s, 1); assert.equal(s.state, 'lost'); assert.equal(s.uptime, 0); }
});

test('the Storm Herald silences, sheds, and parts over both roads without jumping', () => {
  const s = make(), t = s.place('watchtower', 9, 15), far = s.place('watchtower', 16, 7), e = put(s, 'storm', 18);
  run(s, 6.2);
  assert(t.silenced > 3 && far.silenced <= 0, 'the nearest'); assert(s.enemies.filter((x) => x.type === 'null').length === 6);
  run(s, 2);
  run(s, 2.2); assert(t.silenced <= 0, 'it recovers');
  s.hit(e, e.hp - e.maxHp * 0.49, 'heavy'); run(s, 0.1);
  const halves = s.enemies.filter((x) => x.type === 'squall');
  assert(e.dead); assert.equal(halves.length, 2); assert.deepEqual(halves.map((h) => h.route).sort(), [0, 1]);
  for (const h of halves) assert(Math.abs(h.hp - e.maxHp * 0.245) < 2);
  const was = halves.map((h) => [h.x, h.y]); let biggest = 0;
  run(s, 3, () => halves.forEach((h, i) => { biggest = Math.max(biggest, Math.hypot(h.x - was[i][0], h.y - was[i][1])); was[i] = [h.x, h.y]; }));
  assert(biggest < 0.14, `drifts over (${biggest})`);
  const status = UK.bossStatus(s); assert.equal(status.name, 'The Storm Herald'); assert(status.hp / status.max < 0.5);
  const gold = s.gold; s.enemies = s.enemies.filter((x) => x.type === 'squall'); for (const h of halves) s.hit(h, 1e5, 'heavy'); s.step();
  assert.equal(s.gold, gold + 600); assert.equal(s.enemies.filter((x) => x.type === 'flaky').length, 12);
});

test('a silenced tower does not shoot', () => {
  const s = make(), t = s.place('watchtower', 18, 14);
  for (let i = 0; i < 6; i++) put(s, 'leak', 24 + i * 0.4);
  run(s, 2); assert(s.events.some((e) => e.type === 'fire'), 'it can reach them');
  s.events.length = 0; t.silenced = 3; run(s, 2.5); assert(!s.events.some((e) => e.type === 'fire'));
  run(s, 1.5); assert(s.events.some((e) => e.type === 'fire') || !s.enemies.length);
});

test('the Eclipse: darkness until a bell, armor for phase two, a run and golems for phase three', () => {
  const s = make({ wave: 40 }), e = put(s, 'outage', 24), inside = s.place('watchtower', 18, 14), away = s.place('watchtower', 9, 6);
  run(s, 9);
  assert(s.dark, 'it puts out a quarter of the map'); assert.equal(s.darkAt(away), false);
  const dim = s.darkAt(inside) ? inside : s.place('watchtower', Math.floor(e.x) + (s.dark.qx ? 1 : -1), Math.floor(e.y) - 1) || inside;
  if (s.darkAt(dim)) { assert(Math.abs(s.rangeOf(dim) - dim.stats.range * 0.7) < 1e-9); s.toll(dim.x, dim.y, 2); assert.equal(s.rangeOf(dim), dim.stats.range); }
  const hurt = (dtype) => { const hp = e.hp; s.hit(e, 100, dtype); return Math.round(hp - e.hp); };
  assert.equal(hurt('pierce'), 100);
  e.hp = e.maxHp * 0.6; s.step(); assert.equal(e.phase, 2);
  assert.deepEqual(['pierce', 'magic', 'fire', 'blast', 'heavy'].map(hurt), [10, 10, 10, 100, 100]);
  e.hp = e.maxHp * 0.3; s.step(); assert.equal(e.phase, 3); assert.equal(hurt('magic'), 100);
  run(s, 9); assert(Math.abs(e.pace - 0.5) < 1e-6); assert(s.enemies.some((x) => x.type === 'monolith'));
  s.hit(e, 1e6, 'heavy'); assert(e.dead); assert.equal(s.dark, null);
});

test('the Kraken: arms first, shelter behind them, then the head', () => {
  const s = make({ difficulty: 'hard', wave: 30 }), e = put(s, 'kraken', 0);
  assert.equal(e.route, 1);
  run(s, 40); assert(e.settled); const arms = s.enemies.filter((x) => x.type === 'tentacle'); assert.equal(arms.length, 4);
  const t = s.place('trebuchet', 18, 16);
  assert.equal(s.targetable(e, t), false); const hp = e.hp; s.hit(e, 500, 'heavy'); assert.equal(e.hp, hp);
  const behind = put(s, 'leak', arms[3].dist - 0.8, { route: 1 }), clear = put(s, 'leak', 8, { route: 1 });
  for (const x of [behind, clear]) { x.traits = {}; const h = x.hp; s.hit(x, 10, 'blast'); x.took = h - x.hp; }
  assert.equal(behind.took, 5); assert.equal(clear.took, 10); s.step(); assert(behind.pace < clear.pace * 0.4);
  // new arrivals take the other road
  s.groups = [{ type: 'null', n: 4, gap: 0.1, left: 4, wait: 0 }]; run(s, 1); assert(s.enemies.filter((x) => x.type === 'null').every((x) => x.route === 0));
  s.groups = [{ type: 'null', n: 1, gap: 1, left: 1, wait: 1e9 }];
  s.hit(arms[0], 1e5, 'heavy'); s.hit(arms[1], 1e5, 'heavy'); assert(s.targetable(e, t)); assert(UK.krakenOpen(e));
  const p = s.lead(e, 3); assert.deepEqual([p.x, p.y], [e.x, e.y], 'what is thrown at it lands on it, not on the road');
  const up = s.uptime; run(s, 60); assert(s.uptime < up, 'it costs Morale while it lies there');
  const gold = s.gold; s.hit(e, 1e6, 'heavy'); s.step();
  assert(e.dead && arms.every((a) => a.dead)); assert.equal(s.gold, gold + 1500); assert.equal(s.enemies.filter((x) => x.type === 'debt').length, 2);
});

test('the Kraken comes up somewhere even on a map that does not say where', () => {
  const s = make({ difficulty: 'hard' }), k = s.map.def.kraken; s.map.def.kraken = undefined;
  try { const e = put(s, 'kraken', 0); run(s, 20); assert(e.settled); assert(Number.isFinite(e.x)); } finally { s.map.def.kraken = k; }
});

// Each boss in its own wave, against what the scripted player would have built with the gold earned by then. The Eclipse on
// Hard brings the Kraken with it.
for (const [name, wave, difficulty, gold] of [['The Storm Herald', 20, 'normal', 15000], ['Kraken of the Deep', 30, 'hard', 33000], ['The Eclipse', 40, 'normal', 73000]]) {
  test(`${name} can be beaten (wave ${wave}, ${difficulty})`, () => {
    for (let seed = 1; seed <= 3; seed++) {
      const s = new UK.Sim({ difficulty, seed }), bot = new UK.Bot(s); s.wave = wave - 1; s.gold += gold;
      bot.act(); let met = 0;
      while (s.state === 'wave') { if (s.tick % 20 === 0 && s.enemies.length) { const n = bot.next; bot.act(); assert(bot.next >= n); } s.step(); met = Math.max(met, s.enemies.filter((e) => e.def.boss).length); s.events.length = 0; assert(s.tick < 60 * 1200); }
      assert(met > 0); console.log(`# ${name}, seed ${seed}: ${s.state}, Morale ${s.uptime}/${s.maxUptime}, ${(s.tick / 60).toFixed(0)} s`); assert.notEqual(s.state, 'lost');
    }
  });
}

// ---- growth and the early call ----

test('health grows from wave 11, harder from 21, and bosses keep their own', () => {
  const at = (w, d = 'normal') => UK.healthAt(d, w) / UK.DIFFICULTY[d].hp;
  for (let w = 1; w <= 10; w++) assert.equal(at(w), 1);
  assert(Math.abs(at(11) - 1.02) < 1e-9); assert(Math.abs(at(20) - 1.02 ** 10) < 1e-9); assert(Math.abs(at(21) / at(20) - 1.04) < 1e-9); assert(Math.abs(at(40) / at(39) - 1.04) < 1e-9);
  assert(at(40, 'easy') < at(40) && at(40) < at(40, 'hard'));
  assert.equal(UK.healthAt('hard', 40, 'outage'), 1.2);
  const s = make({ wave: 40 }), e = put(s, 'null', 5), b = put(s, 'outage', 5);
  assert(Math.abs(e.maxHp - 10 * UK.healthAt('normal', 40)) < 1e-9); assert.equal(b.maxHp, 26000);
  // what comes out of something grew with the wave it came in
  const m = put(s, 'monolith', 8, { wave: 25 }); s.hit(m, 1e5, 'heavy'); s.step();
  for (const c of s.enemies.filter((x) => x.type === 'leak')) assert(Math.abs(c.maxHp - 46 * UK.healthAt('normal', 25)) < 1e-9);
});

test('sounding the horn early pays a gold for each second not waited', () => {
  const s = new UK.Sim({ seed: 1, waves: UK.WAVES.slice(0, 3).map((w) => ({ ...w, groups: [{ type: 'null', n: 1, gap: 1, at: 0 }] })) });
  assert.equal(s.earlyBonus(), 0, 'nothing for the first');
  s.startWave(); while (s.state === 'wave') { s.step(); for (const e of s.enemies) s.hit(e, 999, 'heavy'); }
  assert.equal(s.earlyBonus(), 20); run(s, 5); assert.equal(s.earlyBonus(), 15);
  const gold = s.gold; s.startWave(); assert.equal(s.gold, gold + 15); assert.equal(s.earlyBonus(), 0);
  assert.equal(s.events.filter((e) => e.type === 'wave').pop().early, 15);
  while (s.state === 'wave') { s.step(); for (const e of s.enemies) s.hit(e, 999, 'heavy'); }
  run(s, 30); assert.equal(s.earlyBonus(), 0); assert.equal(s.state, 'build', 'the horn still waits for you');
});

// ---- the waves as a whole ----

const threat = (w, difficulty = 'normal') => {
  const hp = (type) => { const d = UK.ENEMIES[type]; return d.hp + d.pops.reduce((sum, [c, n]) => sum + hp(c) * n, 0); };
  const health = (g) => hp(g.type) * (g.traits && (g.traits.armored || g.traits.hidden) ? 1.5 : 1) * (g.type === 'zombie' || g.type === 'race' ? 1.5 : 1) * g.n;
  return UK.waveGroups(UK.WAVES[w - 1], difficulty).reduce((sum, g) => sum + health(g), 0) * UK.healthAt(difficulty, w);
};

test('wave composition: real enemies, real gaps, pairs in pairs, layers never march on their own', () => {
  assert.equal(UK.WAVES.length, 40);
  UK.WAVES.forEach((w, i) => {
    const n = i + 1;
    assert(w.name && w.groups.length, `wave ${n}`);
    for (const g of w.groups) {
      const d = UK.ENEMIES[g.type];
      assert(d, `wave ${n}: ${g.type}`); assert(!d.layer, `wave ${n}: ${g.type} only comes out of others`);
      assert(Number.isInteger(g.n) && g.n > 0 && g.gap > 0 && g.at >= 0);
      for (const k of Object.keys(g)) assert(['type', 'n', 'gap', 'at', 'pack', 'traits', 'only', 'route'].includes(k), `wave ${n}: ${k}`);
      for (const k in g.traits) assert(UK.TRAITS[k] && !d.traits[k], `wave ${n}: ${k} on ${g.type} changes nothing`);
      if (g.only) assert(UK.DIFFICULTY[g.only]);
      if (d.traits.twin) assert(g.pack === 2 && g.n % 2 === 0, `wave ${n}: twins come in pairs`);
      assert((g.n / (g.pack || 1)) * g.gap + g.at < 120, `wave ${n}: everyone is on the road within two minutes`);
      if (d.boss) assert(g.n === 1);
    }
    assert(w.groups.some((g) => g.at === 0 || UK.ENEMIES[g.type].boss), `wave ${n} starts at once`);
    for (const difficulty in UK.DIFFICULTY) assert(UK.waveGroups(w, difficulty).length);
  });
  assert.equal(new Set(UK.WAVES.map((w) => w.name)).size, 40, 'every wave has its own name');
});

test('bosses come on waves 20, 30 and 40, and the Kraken only on Hard', () => {
  const bosses = (difficulty) => UK.WAVES.flatMap((w, i) => UK.waveGroups(w, difficulty).filter((g) => UK.ENEMIES[g.type].boss).map((g) => `${i + 1}:${g.type}`));
  assert.deepEqual(bosses('normal'), ['20:storm', '40:outage']); assert.deepEqual(bosses('easy'), bosses('normal'));
  assert.deepEqual(bosses('hard'), ['20:storm', '30:kraken', '40:outage', '40:kraken']);
});

test('the difficulty curve: each stretch of five waves is tougher than the last, and no wave is a cliff or a rest for long', () => {
  const t = UK.WAVES.map((w, i) => threat(i + 1)), five = [];
  for (let i = 0; i < 40; i += 5) five.push(t.slice(i, i + 5).reduce((a, b) => a + b) / 5);
  console.log(`# mean health on the road by fives: ${five.map((v) => Math.round(v)).join(' ')}`);
  for (let i = 1; i < five.length; i++) assert(five[i] > five[i - 1] * 1.15, `waves ${i * 5 + 1} to ${i * 5 + 5}`);
  for (let i = 10; i < 39; i++) { const before = Math.max(...t.slice(0, i)); assert(t[i] < before * 2.6, `wave ${i + 1} is ${(t[i] / before).toFixed(1)} times anything before it`); }
  for (const type in UK.ENEMIES) { const d = UK.ENEMIES[type]; if (!d.layer) assert(UK.WAVES.some((w) => w.groups.some((g) => g.type === type)), `${type} marches somewhere`); }
});

test('every kind of enemy is met alone or nearly so before it comes in strength', () => {
  const first = {};
  UK.WAVES.forEach((w, i) => { const fresh = w.groups.filter((g) => !(g.type in first)); for (const g of fresh) first[g.type] = i + 1; if (i && i < 38) assert(fresh.filter((g) => g.type !== 'kraken').length <= 1, `wave ${i + 1} introduces one thing`); });
});

