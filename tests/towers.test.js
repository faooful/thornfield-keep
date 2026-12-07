// Every tower, path and tier: that it can be bought, that it works, and that it shows. The scripted builds at the end fight
// the same battle once for each of the 24 tier-4 upgrades.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const UK = require('./load.js');
for (const f of ['palette', 'materials', 'raster', 'props', 'towers', 'units']) require(path.join(__dirname, `../src/art/${f}.js`));

const make = (opts = {}) => { const s = new UK.Sim({ seed: 1, ...opts }); s.gold = 100000; s.state = 'wave'; s.groups = [{ type: 'null', n: 1, gap: 1, left: 1, wait: 1e9 }]; return s; };
const run = (s, seconds, each) => { for (let i = 0; i < seconds * 60; i++) { s.step(); if (each) each(s); } };
const put = (s, type, dist, extra) => { const e = s.spawn(type, { route: 0, dist, lane: 0, ...extra }); s.enemies.push(e); s.born.length = 0; return e; };
const tough = (e, hp = 1e6, traits = {}) => { e.hp = e.maxHp = hp; e.traits = traits; return e; };
const along = (s, x, y, route = 0) => { const r = s.map.routes[route]; let best = 0, bd = Infinity; for (let i = 0; i < r.xs.length; i++) { const d = Math.hypot(r.xs[i] - x, r.ys[i] - y); if (d < bd) { bd = d; best = i; } } return best / 16; };
const build = (s, type, x, y, tiers) => {
  const t = s.place(type, x, y);
  assert(t, `${type} at ${x},${y}: ${s.canPlace(type, x, y)}`);
  tiers.forEach((n, p) => { for (let i = 0; i < n; i++) assert(s.upgrade(t.id, p), `${type} ${tiers} path ${p}: ${s.canUpgrade(t, p)}`); });
  return t;
};
const tally = (s) => { const seen = {}; const emit = s.emit.bind(s); s.emit = (type, data) => { seen[type] = (seen[type] || 0) + 1; emit(type, data); }; return seen; };
const still = (e) => { e.def = { ...e.def, speed: 0 }; return e; };

test('there are eight towers, on keys 1 to 8', () => {
  assert.deepEqual(Object.values(UK.TOWERS).map((t) => t.key).sort(), ['1', '2', '3', '4', '5', '6', '7', '8']);
});

test('every path can be bought to tier 4 with a tier 2 beside it, for its listed price, and no further', () => {
  for (const type in UK.TOWERS) for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) {
    if (p === q) continue;
    const s = make({ difficulty: 'normal' }), t = s.place(type, 18, 14), third = 3 - p - q;
    for (let i = 0; i < 4; i++) { const was = s.gold; assert(s.upgrade(t.id, p)); assert.equal(was - s.gold, UK.TOWERS[type].paths[p].tiers[i].cost); }
    for (let i = 0; i < 2; i++) assert(s.upgrade(t.id, q));
    assert.equal(s.canUpgrade(t, p), 'max'); assert.equal(s.canUpgrade(t, q), 'second'); assert.equal(s.canUpgrade(t, third), 'third');
    for (const k of [p, q, third]) assert.equal(s.upgrade(t.id, k), false);
    assert.deepEqual([t.tiers[p], t.tiers[q], t.tiers[third]], [4, 2, 0]);
  }
});

test('the lock the charter shows is the rule the sim holds', () => {
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) for (let c = 0; c <= 4; c++) {
    const t = [a, b, c], order = [...t].sort();
    if (order[0] > 0 || order[1] > 2) continue;
    for (let p = 0; p < 3; p++) assert.equal(UK.upgradeBlock(t, p) === '', t[p] < UK.pathLimit(t, p), `${t} path ${p}`);
  }
});

test('every tier of every path changes the numbers and the picture', () => {
  const picture = (type, tiers) => { const m = new UK.Mesh(), art = UK.TOWER_ART[type]; art.build(m, tiers); m.at(0, 0, art.height(tiers), () => art.part(m, tiers, 0)); const sp = UK.renderMesh(m, { ss: 2 }); let h = sp.w * 7919 + sp.h; for (let i = 0; i < sp.data.length; i++) h = (Math.imul(h, 31) + sp.data[i]) | 0; return h; };
  for (const type in UK.TOWERS) for (let p = 0; p < 3; p++) {
    let was = picture(type, [0, 0, 0]), stats = JSON.stringify(UK.towerStats(type, [0, 0, 0]));
    const seen = new Set([was]);
    for (let n = 1; n <= 4; n++) {
      const t = [0, 0, 0].with(p, n), now = picture(type, t), s = JSON.stringify(UK.towerStats(type, t));
      assert(!seen.has(now), `${UK.TOWERS[type].paths[p].tiers[n - 1].name} looks like the tier before`);
      assert.notEqual(s, stats, `${type} ${t} does nothing`);
      seen.add(now); was = now; stats = s;
    }
  }
});

test('the keep\'s own people have a picture for every kind', () => {
  for (const k of ['spearman', 'captain', 'knight', 'scout', 'dog', 'hound', 'seer', 'prime', 'alpha']) for (let f = 0; f < UK.UNIT_FRAMES; f++) { const m = new UK.Mesh(); UK.UNIT_ART[k].build(m, f, k); assert(m.mat.length > 50 && m.mat.every((x) => x.ramp), `${k} ${f}`); }
});

// ---- Barracks ----

test('spearmen hold an enemy, it eases to a crawl, and others pass', () => {
  const s = make(), t = build(s, 'barracks', 18, 14, [0, 0, 0]);
  run(s, 4);
  assert.equal(t.units.length, 3); assert(t.rally.road);
  const e = tough(put(s, 'leak', t.rally.dist - 2, { route: t.rally.route })); let biggest = 0, was = null;
  run(s, 6, () => { if (was !== null) biggest = Math.max(biggest, Math.abs(e.pace / 60 - was)); was = e.pace / 60; });
  assert(Math.abs(e.dist - t.rally.dist) < 1.6, `held at the line, not ${e.dist - t.rally.dist}`);
  assert(e.pace > 0.02 && e.pace < 0.2, 'a crawl, never a dead stop'); assert(biggest < 0.004, 'eases in');
  const boss = tough(put(s, 'leak', t.rally.dist - 1.5, { route: t.rally.route })); boss.def = { ...boss.def, boss: true, speed: 1 };
  const wisp = tough(put(s, 'flaky', t.rally.dist - 1.5, { route: t.rally.route }));
  run(s, 4);
  assert(boss.dist > t.rally.dist + 2); assert(wisp.dist > t.rally.dist + 2);
});

test('a spearman can fall, comes back, and the others close up', () => {
  const s = make(), t = build(s, 'barracks', 18, 14, [0, 0, 0]), seen = tally(s);
  run(s, 4);
  still(tough(put(s, 'monolith', t.rally.dist, { route: t.rally.route })));
  run(s, 14);
  assert(seen.manDown >= 1); assert(t.units.some((u) => u.down > 0));
  s.enemies.forEach((e) => { e.dead = true; });
  run(s, 12);
  assert(t.units.every((u) => u.down <= 0 && u.hp === u.maxHp)); assert(seen.muster >= 1);
});

test('the rally point moves, only to a road in range; Remote Config reaches further', () => {
  const s = make(), t = build(s, 'barracks', 18, 14, [0, 0, 0]), from = { ...t.rally };
  assert.equal(s.setRally(t.id, 18.5, 14.5 - 8), false);
  const far = s.map.at(0, along(s, 15.3, 13.5), {});
  assert.equal(s.setRally(t.id, far.x, far.y), false);
  s.upgrade(t.id, 2); s.upgrade(t.id, 2);
  assert(s.setRally(t.id, far.x, far.y)); assert(Math.hypot(t.rally.x - from.x, t.rally.y - from.y) > 1);
  run(s, 6);
  for (const u of t.units) assert(Math.hypot(u.x - t.rally.x, u.y - t.rally.y) < 1.2, 'they walked there');
});

test('barracks upgrades: numbers, captain, knights, scouts, scaling and the fleet', () => {
  const kinds = (t) => t.units.map((u) => u.kind).join();
  let s = make(), t = build(s, 'barracks', 18, 14, [3, 0, 0]);
  assert.equal(kinds(t), 'spearman,spearman,spearman,spearman,spearman,spearman,captain'); assert.equal(t.units[6].maxHp, 400);
  run(s, 4);
  const three = [0, 0.2, 0.4].map((d) => still(tough(put(s, 'null', t.rally.dist + d, { route: t.rally.route }))));
  t.units.splice(0, 6); run(s, 3); assert(three.every((e) => e.grip > 0.5), 'the captain holds three');
  s = make(); t = build(s, 'barracks', 18, 14, [0, 4, 0]);
  assert.equal(kinds(t), 'knight,knight,knight'); assert.equal(t.units[0].maxHp, 300); assert.equal(t.stats.dtype, 'heavy'); assert.equal(t.units[0].dmg, 40);
  s = make(); t = build(s, 'barracks', 18, 14, [0, 0, 3]); run(s, 4);
  const hidden = tough(put(s, 'flaky', t.rally.dist, { route: t.rally.route }), 1e6, { hidden: true }); s.stepEnemies(); s.stepTowers();
  assert(hidden.revealed > 0, 'scouts reveal');
  s = make(); t = build(s, 'barracks', 18, 14, [4, 0, 0]); s.powersAtWave(); run(s, 3);
  for (let i = 0; i < 16; i++) s.hit(put(s, 'null', t.rally.dist, { route: t.rally.route }), 999, 'heavy');
  run(s, 0.1); assert.equal(t.units.filter((u) => u.kind === 'spearman').length, 8, 'two more for sixteen pops');
  for (let i = 0; i < 80; i++) s.hit(put(s, 'null', t.rally.dist, { route: t.rally.route }), 999, 'heavy');
  run(s, 0.1); assert.equal(t.units.filter((u) => u.kind === 'spearman').length, 10, 'ten at most');
  s.powersAtWave(); assert.equal(t.units.filter((u) => u.kind === 'spearman').length, 6);
  s = make(); const a = build(s, 'barracks', 18, 14, [0, 0, 0]), b = build(s, 'barracks', 16, 12, [0, 0, 4]);
  assert.equal(a.units[0].maxHp, 90); assert.equal(a.units[0].dmg, 9);
  a.units[0].down = 5; s.powersAtWave(); assert.equal(a.units[0].down, 0); assert.equal(a.units[0].hp, 90);
  s.sell(b.id); assert.equal(a.units[0].maxHp, 60);
});

// ---- Log Mill ----

test('the mill pays more for pops in range, the better mill pays, and fractions are not lost', () => {
  const s = make(), t = build(s, 'mill', 16, 12, [0, 0, 0]), at = along(s, 16.5, 13.5), gold = s.gold;
  for (let i = 0; i < 20; i++) { const e = put(s, 'null', at); s.stepEnemies(); s.hit(e, 999, 'heavy'); }
  assert.equal(s.gold - gold, 20 * 7 + 21); assert.equal(t.earned, 21);
  const far = put(s, 'null', 5); s.stepEnemies(); const g = s.gold; s.hit(far, 999, 'heavy'); assert.equal(s.gold - g, 7);
  const best = build(s, 'mill', 18, 12, [4, 0, 0]), h = s.gold, e = put(s, 'monolith', at); s.stepEnemies(); s.hit(e, 9999, 'heavy');
  assert.equal(s.gold - h, 80); assert.equal(best.earned, 40); assert.equal(t.earned, 21);
});

test('mill upgrades: slow, stripping, patterns, the flood and the treasury', () => {
  let s = make(), t = build(s, 'mill', 16, 12, [0, 2, 0]), at = along(s, 16.5, 13.5), e = tough(put(s, 'null', at - 1)), d = e.dist;
  run(s, 0.1); d = e.dist; run(s, 0.5); assert(Math.abs((e.dist - d) / (1.15 * 0.5) - 0.74) < 0.02);
  s = make(); t = build(s, 'mill', 16, 12, [3, 0, 0]); e = still(put(s, 'leak', at)); run(s, 0.1); e.hp = 10; run(s, 4); assert.equal(e.hp, 10, 'nothing grows back here');
  e.shield = 15; run(s, 0.5); assert.equal(e.shield, 0);
  s = make(); t = build(s, 'mill', 16, 12, [0, 3, 0]);
  e = still(tough(put(s, 'null', at))); run(s, 0.1); let hp = e.hp; s.hit(e, 100, 'heavy'); assert.equal(hp - e.hp, 100);
  for (let i = 0; i < 20; i++) { const q = put(s, 'null', at); s.stepEnemies(); s.hit(q, 999, 'heavy'); }
  run(s, 0.1); hp = e.hp; s.hit(e, 100, 'heavy'); assert.equal(Math.round(hp - e.hp), 120);
  s = make(); t = build(s, 'mill', 16, 12, [0, 4, 0]); const seen = tally(s), row = [0, 1, 2].map((k) => still(tough(put(s, 'leak', at - k))));
  run(s, 4); assert.equal(seen.flood, 1); for (const q of row) { assert.equal(Math.round(1e6 - q.hp), 140); assert(q.dist < at); } assert.equal(s.floods.length, 0);
  run(s, 10); assert.equal(seen.flood, 2);
  s = new UK.Sim({ seed: 1 }); s.gold = 1e5; t = build(s, 'mill', 16, 12, [0, 0, 4]); build(s, 'mill', 18, 12, [0, 0, 4]); s.gold = 5000; s.wave = 1; s.state = 'wave'; s.endWave();
  assert.equal(s.gold, 5000 + 80 + 500 + 500 + 50, 'one treasury pays interest');
});

// ---- Ballista ----

test('a ballista bolt runs through a line, and its upgrades count', () => {
  const line = (tiers, n = 12, type = 'null') => {
    const s = make(), t = build(s, 'ballista', 10, 12, tiers), r = [];
    for (let i = 0; i < n; i++) r.push(still(tough(put(s, type, 20), 1e6, type === 'monolith' ? { armored: true } : {})));
    s.stepEnemies();
    for (const c of s.cells) c.length = 0;
    r.forEach((e, i) => { e.x = t.x + 1.3 + i * 0.4; e.y = t.y; s.cells[Math.floor((e.y + 6) / 2) * 24 + Math.floor((e.x + 6) / 2)].push(e); });
    t.aim = 0;
    s.fire(t, { ...r[0], dist: 20, pace: 0 }, 0);
    for (const o of s.shots) { const f = o.s.speed; o.vx = f; o.vy = 0; o.run = null; if (o.s.abreast > 1) { const k = s.shots.indexOf(o); o.y = t.y + [0, -0.3, 0.3][k]; o.x = t.x; } }
    for (let i = 0; i < 60; i++) s.stepShots();
    return r.map((e) => Math.round(1e6 - e.hp));
  };
  const hits = (l) => l.filter((d) => d > 0).length;
  assert.equal(hits(line([0, 0, 0])), 6); assert.equal(line([0, 0, 0])[0], 30);
  assert.equal(hits(line([0, 1, 0])), 10); assert.equal(line([1, 0, 0])[0], 44);
  assert.deepEqual(line([2, 0, 0]).slice(0, 4), [44, 53, 62, 70]);
  assert.equal(line([2, 1, 0])[8], 88, 'up to double');
  assert.equal(line([0, 0, 0], 3, 'monolith')[0], 3); assert.equal(line([3, 0, 0], 3, 'monolith')[0], 44);
  assert(line([0, 3, 0])[0] > 30, 'three bolts, wide enough to meet');
});

test('it turns slowly, tenth bolts are golden, runs go to the breach and back, and a leak enrages it', () => {
  let s = make(), t = build(s, 'ballista', 18, 14, [0, 0, 0]); const at = along(s, 18.5, 13.5), back = (o) => Math.atan2(Math.sin(o), Math.cos(o));
  t.aim = 2.6; t.cool = 0; let e = still(tough(put(s, 'null', along(s, 21.5, 11.5)))); let was = t.aim, most = 0;
  run(s, 2, () => { most = Math.max(most, Math.abs(back(t.aim - was))); was = t.aim; });
  assert(most <= 2.6 / 60 + 0.21, `turned ${most} in a tick`); assert(1e6 - e.hp > 0, 'and it shot');
  s = make(); t = build(s, 'ballista', 18, 14, [4, 0, 0]); still(tough(put(s, 'monolith', at + 1.5), 1e6)); let golden = 0, shots = new Set();
  run(s, 30, () => { for (const o of s.shots) { if (!shots.has(o.id)) { shots.add(o.id); if (o.golden) golden++; } } });
  assert(shots.size >= 10); assert.equal(golden, Math.floor(shots.size / 10));
  s = make(); t = build(s, 'ballista', 18, 14, [0, 4, 0]); const near = still(tough(put(s, 'null', at))), behind = still(tough(put(s, 'null', 8))); let low = 99;
  run(s, 14, () => { for (const o of s.shots) if (o.kind === 'run') low = Math.min(low, o.run.dist); });
  assert(low < 1.6, 'to the breach'); assert(1e6 - behind.hp >= 60, 'struck going and coming'); assert(near.hp < 1e6);
  s = make(); t = build(s, 'ballista', 18, 14, [0, 0, 4]); const calm = s.haste(t); s.leak(put(s, 'null', 40)); run(s, 0.05); assert.equal(s.haste(t), calm * 4); run(s, 6.1); assert.equal(s.haste(t), calm);
});

// ---- Hound Kennel ----

test('dogs chase, bite, cling, spread out and go home', () => {
  const s = make(), t = build(s, 'kennel', 18, 14, [0, 0, 0]), seen = tally(s), at = along(s, 18.5, 13.5);
  const a = tough(put(s, 'leak', at - 3)), b = tough(put(s, 'leak', at - 2)); let most = 0;
  run(s, 4, () => { for (const u of t.units) most = Math.max(most, Math.hypot(u.x - u.px, u.y - u.py)); });
  assert(a.hp < 1e6 && b.hp < 1e6, 'one each'); assert(seen.bite > 4); assert(most <= 3 / 60 + 1e-9, 'never teleports');
  assert.equal((1e6 - a.hp) % 8, 0);
  a.dead = b.dead = true; run(s, 6);
  for (const u of t.units) assert(Math.hypot(u.x - u.post.x, u.y - u.post.y) < 0.2, 'home again');
});

test('kennel upgrades: pack, sight, kin, hunt, alpha, litter and prime', () => {
  const at = along(make(), 18.5, 13.5);
  let s = make(), t = build(s, 'kennel', 18, 14, [0, 3, 0]); assert.equal(t.units.length, 6);
  s = make(); t = build(s, 'kennel', 18, 14, [0, 0, 1]); const wisp = still(tough(put(s, 'flaky', at), 1e6, { hidden: true })); run(s, 3); assert.equal(wisp.hp, 1e6, 'cannot see it');
  s.upgrade(t.id, 2); run(s, 4); assert(wisp.hp < 1e6); assert(wisp.revealed > 0);
  s = make(); t = build(s, 'kennel', 18, 14, [2, 0, 0]); t.units.length = 1; let a = still(tough(put(s, 'leak', at))), b = still(tough(put(s, 'leak', at + 0.4))), c = still(tough(put(s, 'null', at + 0.4)));
  run(s, 3); assert(a.hp < 1e6 && b.hp < 1e6 && c.hp === 1e6, 'its own kind, for half');
  s = make(); t = build(s, 'kennel', 18, 14, [3, 0, 0]); t.units.length = 1; a = still(tough(put(s, 'null', at))); b = still(tough(put(s, 'monolith', at - 1.2))); run(s, 3);
  assert(b.hp < 1e6 && a.hp === 1e6, 'goes for what carries most'); assert.equal((1e6 - b.hp) % 24, 0, 'and bites twice as hard');
  s = make(); t = build(s, 'kennel', 18, 14, [4, 2, 0]); assert.deepEqual(t.units.map((u) => u.kind), ['alpha', 'hound']);
  a = tough(put(s, 'monolith', at)); run(s, 1); let from = a.dist; run(s, 3); assert(a.dist < from, 'dragged back'); assert(1e6 - a.hp > 1000);
  s = make(); t = build(s, 'kennel', 18, 14, [0, 4, 0]); assert.equal(t.units.length, 12); a = still(tough(put(s, 'null', 8))); run(s, 9); assert(a.hp < 1e6, 'the whole map');
  s = make(); build(s, 'kennel', 18, 14, [0, 0, 4]); a = tough(put(s, 'monolith', 6), 5000, { armored: true }); b = tough(put(s, 'monolith', 6), 4000, { armored: true }); run(s, 0.5);
  assert(a.primed > 0 && b.primed <= 0); assert.equal(Math.round(s.hit(a, 100, 'pierce')), 55); assert.equal(Math.round(s.hit(b, 100, 'pierce')), 10); assert(Math.abs(a.pace / b.pace - 0.5) < 0.01);
});

// ---- Bell Tower ----

test('a bell tolls only when something hears it, slows and reveals, and wakes nothing', () => {
  const s = make(), t = build(s, 'bell', 18, 14, [0, 0, 0]), seen = tally(s), at = along(s, 18.5, 13.5);
  run(s, 6); assert.equal(seen.toll, undefined);
  const e = put(s, 'flaky', at), ooze = still(put(s, 'leak', at)); ooze.hp = 20; ooze.sinceHit = 5;
  run(s, 0.1); assert.equal(seen.toll, 1); assert.equal(e.slow, 0.2); assert(e.revealed > 2.5); assert(ooze.hp > 20, 'a toll is not a blow: it still grows');
  assert.equal(seen.hit, undefined);
  run(s, 4.2); assert.equal(seen.toll, 2); assert.equal(t.damage, 0);
});

test('bell upgrades: push, neighbours, shared damage, bursts', () => {
  const at = along(make(), 18.5, 13.5);
  let s = make(), t = build(s, 'bell', 18, 14, [3, 0, 0]), e = still(tough(put(s, 'null', at))); run(s, 0.5); assert(e.dist < at - 0.2); assert(Math.abs(e.slowTime - 2.7) < 0.1);
  s = make(); const w = build(s, 'watchtower', 18, 12, [0, 0, 0]), mill = build(s, 'mill', 16, 12, [0, 0, 0]); t = build(s, 'bell', 18, 14, [0, 2, 0]);
  assert(Math.abs(w.stats.range - 3.8) < 1e-9); assert.equal(mill.stats.range, 3);
  s.upgrade(t.id, 1); e = still(tough(put(s, 'null', along(s, 18.5, 13.5)))); t.cool = 9; run(s, 0.5); w.cool = 5; t.cool = 0; s.stepTowers(); s.stepTowers(); assert(w.cool < 1, 'shot again at the toll');
  s.upgrade(t.id, 1); assert.equal(w.rateBuff, 0.35); assert.equal(w.stats.detect, true);
  s.sell(t.id); assert.equal(w.rateBuff, 0); assert.equal(w.stats.detect, false); assert(Math.abs(w.stats.range - 3.4) < 1e-9);
  s = make(); t = build(s, 'bell', 18, 14, [0, 0, 3]); const four = [0, 0.1, 0.2, 0.3].map((k) => still(tough(put(s, 'null', at + k)))); run(s, 0.1); for (const q of four) assert.equal(Math.round(1e6 - q.hp), 60);
  assert(four[0].mark === 0.1);
  s = make(); t = build(s, 'bell', 18, 14, [0, 0, 4]); const seen = tally(s), a = still(tough(put(s, 'null', at), 2000)), b = still(tough(put(s, 'null', at + 0.2), 1e6));
  run(s, 0.1); const hp = b.hp; s.hit(a, 5000, 'heavy'); run(s, 0.5); assert.equal(seen.crash, 1); assert.equal(Math.round(hp - b.hp), 660);
});

// ---- all of it ----

// One fight against everything there is, for each tier 4 with each crosspath. Everything it did is counted.
const fight = (type, tiers) => {
  const s = new UK.Sim({ seed: 9 }); s.gold = 1e6;
  build(s, 'watchtower', 16, 12, [2, 0, 2]); build(s, 'trebuchet', 16, 10, [2, 0, 0]);
  // The four kinds every tower must answer (plain, hidden, regen and splitting, armored), not the whole roster: bosses would end the fight.
  const t = build(s, type, 18, 14, tiers), seen = tally(s), kinds = ['null', 'flaky', 'leak', 'monolith'];
  s.waves = [{ name: 'all', groups: kinds.map((k, i) => ({ type: k, n: 12, gap: 1.1, at: i * 1.5 })) }];
  s.startWave(); s.enemies.length = 0;
  for (let i = 0; i < 60 * 150 && s.state === 'wave'; i++) {
    s.step(); s.events.length = 0;
    if (i === 60 * 20) { const e = s.spawn('null', { route: 0, dist: s.map.routes[0].length - 0.1 }); void e; }
    for (const e of s.enemies) for (const k of ['hp', 'dist', 'x', 'y', 'slow']) assert(Number.isFinite(e[k]), `${type} ${tiers} ${k}`);
    for (const u of t.units || []) assert(Number.isFinite(u.x) && Number.isFinite(u.hp));
    assert(Number.isInteger(s.gold), `${type} ${tiers}: gold ${s.gold}`);
  }
  return { s, t, seen };
};
test('all 24 tier-4 upgrades fight, with either crosspath, and each earns its keep', () => {
  for (const type in UK.TOWERS) for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) {
    if (p === q) continue;
    const tiers = [0, 0, 0].with(p, 4).with(q, 2), { s, t, seen } = fight(type, tiers), name = UK.TOWERS[type].paths[p].tiers[3].name;
    if (!['mill', 'bell'].includes(type)) assert(t.damage > 300, `${name} did ${t.damage}`);
    if (type === 'mill') assert(t.earned > 0 || t.damage > 0, name);
    if (type === 'bell') assert(seen.toll > 5, name);
    if (q === (p ? 0 : 1)) console.log(`# ${name.padEnd(26)} ${tiers.join('')}  damage ${String(Math.round(t.damage)).padStart(6)}  pops ${String(t.pops).padStart(3)}${t.earned ? `  earned ${t.earned}` : ''}  leaks ${s.leaks}`);
  }
});

// Scripted builds around each new tower, and one with all eight, for the first ten waves.
const PLANS = {
  barracks: [['barracks', 18, 14], ['watchtower', 18, 12], ['spire', 16, 12], ['up', 18, 14, 0], ['up', 18, 14, 1], ['watchtower', 20, 11], ['up', 18, 12, 0], ['up', 18, 14, 0], ['up', 18, 14, 1], ['trebuchet', 16, 10], ['up', 18, 12, 0], ['barracks', 19, 12], ['up', 16, 12, 2], ['up', 19, 12, 1], ['up', 18, 14, 1], ['up', 16, 10, 1], ['trebuchet', 19, 11], ['up', 16, 10, 1]],
  mill: [['watchtower', 18, 14], ['mill', 16, 12], ['watchtower', 18, 12], ['up', 18, 14, 0], ['spire', 19, 12], ['trebuchet', 16, 10], ['up', 16, 12, 2], ['up', 18, 14, 0], ['up', 18, 12, 0], ['trebuchet', 19, 11], ['up', 16, 12, 2], ['up', 16, 12, 1], ['up', 16, 10, 1], ['watchtower', 16, 7], ['up', 16, 10, 1], ['up', 18, 12, 0], ['up', 18, 14, 0], ['spire', 11, 7]],
  ballista: [['ballista', 18, 14], ['spire', 18, 12], ['up', 18, 14, 0], ['watchtower', 16, 12], ['up', 18, 14, 2], ['up', 18, 14, 0], ['trebuchet', 16, 10], ['ballista', 19, 11], ['up', 19, 11, 1], ['up', 19, 11, 0], ['up', 18, 14, 2], ['up', 19, 11, 1], ['up', 19, 11, 0], ['spire', 11, 7], ['trebuchet', 19, 12], ['up', 18, 14, 0]],
  kennel: [['watchtower', 18, 14], ['watchtower', 18, 12], ['up', 18, 14, 0], ['kennel', 16, 12], ['spire', 19, 12], ['up', 16, 12, 0], ['up', 16, 12, 1], ['up', 18, 12, 0], ['trebuchet', 16, 10], ['up', 16, 12, 0], ['up', 18, 14, 0], ['up', 16, 10, 1], ['kennel', 19, 11], ['up', 19, 11, 2], ['up', 19, 11, 2], ['up', 16, 10, 1]],
  bell: [['watchtower', 18, 14], ['watchtower', 18, 12], ['up', 18, 14, 0], ['bell', 16, 12], ['up', 18, 12, 0], ['trebuchet', 16, 10], ['up', 16, 12, 2], ['up', 18, 14, 0], ['watchtower', 20, 11], ['up', 18, 12, 0], ['trebuchet', 19, 11], ['up', 16, 12, 0], ['up', 16, 10, 1], ['up', 16, 12, 2], ['up', 20, 11, 0], ['up', 16, 10, 1], ['up', 19, 11, 1], ['up', 20, 11, 0]],
  all: [['barracks', 18, 14], ['watchtower', 18, 12], ['mill', 16, 12], ['up', 18, 12, 0], ['kennel', 19, 12], ['spire', 16, 14], ['up', 19, 12, 0], ['ballista', 16, 10], ['bell', 19, 11], ['up', 16, 10, 0], ['up', 18, 14, 1], ['up', 18, 12, 0], ['trebuchet', 19, 10], ['up', 19, 12, 1], ['up', 16, 12, 2], ['up', 16, 10, 0], ['up', 19, 10, 1]],
};
test('a build around each new tower holds ten waves', () => {
  for (const [name, plan] of Object.entries(PLANS)) for (const difficulty of ['easy', 'normal']) for (let seed = 1; seed <= 2; seed++) {
    const s = new UK.Sim({ difficulty, seed, waves: UK.WAVES.slice(0, 10) }), bot = new UK.Bot(s, plan);
    while (s.state !== 'won' && s.state !== 'lost') { if (s.tick % 20 === 0 || s.state === 'build') bot.act(); s.step(); s.events.length = 0; assert(s.tick < 60 * 60 * 25, 'it ends'); }
    if (seed === 1) console.log(`# ${name.padEnd(9)} ${difficulty.padEnd(7)} ${s.state}, Morale ${s.uptime}/${s.maxUptime}, ${bot.next} of ${plan.length} orders`);
    assert.equal(bot.stuck, null, name); assert.equal(s.state, 'won', `${name} on ${difficulty}`); assert(s.uptime > s.maxUptime * 0.5, `${name} on ${difficulty}: ${s.uptime}`);
  }
});

test('the same battle twice with every kind of unit in it', () => {
  const play = () => { const s = make({ seed: 4 }); [['barracks', 18, 14, [4, 2, 0]], ['kennel', 16, 12, [0, 4, 2]], ['bell', 18, 12, [0, 2, 4]], ['mill', 16, 10, [0, 4, 2]], ['ballista', 19, 11, [2, 4, 0]]].forEach((b) => build(s, ...b)); for (let i = 0; i < 120; i++) put(s, Object.keys(UK.ENEMIES)[i % 4], 4 + i * 0.2, { lane: undefined }); run(s, 25, () => { s.events.length = 0; }); return s.hash(); };
  assert.equal(play(), play());
});

test('a field full of units steps in well under a frame', () => {
  const s = make();
  for (const [type, x, y, tiers] of [['barracks', 18, 14, [4, 2, 0]], ['barracks', 16, 12, [3, 0, 2]], ['kennel', 18, 12, [0, 4, 2]], ['kennel', 16, 10, [0, 4, 0]], ['bell', 19, 11, [0, 2, 4]], ['mill', 11, 7, [0, 4, 2]], ['ballista', 16, 7, [2, 4, 0]], ['ballista', 9, 6, [2, 4, 0]]]) build(s, type, x, y, tiers);
  for (let i = 0; i < 300; i++) tough(put(s, 'null', 4 + (i % 300) / 8));
  const t = process.hrtime.bigint();
  for (let i = 0; i < 240; i++) { s.step(); s.events.length = 0; }
  const ms = Number(process.hrtime.bigint() - t) / 1e6 / 240;
  console.log(`# ${ms.toFixed(2)} ms a step with 300 enemies, 24 dogs and 17 men`);
  assert(ms < 4);
});
