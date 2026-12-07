// The rules, one at a time.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const UK = require('./load.js');

const make = (opts = {}) => { const s = new UK.Sim({ seed: 1, ...opts }); s.gold = 100000; s.state = 'wave'; s.groups = [{ type: 'null', n: 1, gap: 1, left: 1, wait: 1e9 }]; return s; };
const run = (s, seconds) => { for (let i = 0; i < seconds * 60; i++) s.step(); };
const put = (s, type, dist, extra) => { const e = s.spawn(type, { route: 0, dist, lane: 0, ...extra }); s.enemies.push(e); s.born.length = 0; return e; };
// how far along route 0 the road passes nearest a spot
const along = (s, x, y) => { const r = s.map.routes[0]; let best = 0, bd = Infinity; for (let i = 0; i < r.xs.length; i++) { const d = Math.hypot(r.xs[i] - x, r.ys[i] - y); if (d < bd) { bd = d; best = i; } } return best / 16; };
const stats = (o) => ({ ...UK.STAT_DEFAULTS, ...o });

test('the 4/2/0 rule', () => {
  assert.equal(UK.upgradeBlock([0, 0, 0], 0), '');
  assert.equal(UK.upgradeBlock([2, 1, 0], 2), 'third');
  assert.equal(UK.upgradeBlock([3, 2, 0], 1), 'second');
  assert.equal(UK.upgradeBlock([2, 2, 0], 1), '');
  assert.equal(UK.upgradeBlock([4, 2, 0], 0), 'max');
  // every set of tiers the rule lets anyone reach
  const seen = new Set(['000']), todo = [[0, 0, 0]];
  while (todo.length) { const t = todo.pop(); for (let p = 0; p < 3; p++) if (!UK.upgradeBlock(t, p)) { const n = t.slice(); n[p]++; if (!seen.has(n.join(''))) { seen.add(n.join('')); todo.push(n); } } }
  for (const k of seen) { const s = [...k].map(Number).sort((a, b) => b - a); assert(s[0] <= 4 && s[1] <= 2 && s[2] === 0, k); }
  assert(seen.has('420') && seen.has('024') && seen.has('402'));
});

test('building, upgrading and selling move gold and respect the ground', () => {
  const s = new UK.Sim({ seed: 1 });
  assert.equal(s.canPlace('watchtower', 8, 15), 'road');
  assert.equal(s.canPlace('watchtower', 11, 17), 'water');
  assert.equal(s.canPlace('watchtower', -1, 3), 'edge');
  assert.equal(s.canPlace('watchtower', 0, 0), 'blocked');
  const t = s.place('watchtower', 18, 14);
  assert.equal(s.gold, 500);
  assert.equal(s.canPlace('trebuchet', 18, 14), 'tower');
  assert.equal(s.place('watchtower', 18, 14), null);
  assert(s.upgrade(t.id, 0));
  assert.equal(s.gold, 380); assert.equal(t.stats.dmg, 8);
  s.gold = 10; assert.equal(s.canUpgrade(t, 0), 'gold'); assert.equal(s.upgrade(t.id, 0), false);
  assert(s.sell(t.id));
  assert.equal(s.gold, 10 + Math.floor(320 * 0.7)); assert.equal(s.towers.length, 0);
  s.gold = 1000; assert.equal(s.canPlace('watchtower', 18, 14), '');
});

test('upgrades add up in order, and every stat stays sane', () => {
  for (const type in UK.TOWERS) for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) for (let c = 0; c <= 4; c++) {
    const st = UK.towerStats(type, [a, b, c]);
    for (const k of ['range', 'rate', 'speed', 'pierce', 'shots', ...(['mill', 'toll'].includes(st.attack) ? [] : ['dmg'])]) assert(st[k] > 0 && Number.isFinite(st[k]), `${type} ${k}`);
  }
});

test('targeting modes', () => {
  const s = make(), t = s.place('watchtower', 16, 12);
  const at = along(s, 16.5, 13.5), back = put(s, 'null', at - 1.8), front = put(s, 'null', at + 1.6), big = put(s, 'leak', at - 0.6);
  s.stepEnemies();
  t.stats.detect = true;
  const pick = (m) => { t.targeting = m; return s.pickTargets(t, 1)[0]; };
  assert.equal(pick('first'), front); assert.equal(pick('last'), back); assert.equal(pick('strong'), big);
  const near = pick('close'), d = (e) => Math.hypot(e.x - t.x, e.y - t.y);
  assert(d(near) <= Math.min(d(back), d(front), d(big)) + 1e-9);
});

test('first means nearest the keep, whichever fork it took', () => {
  const s = make(), [a, b] = s.map.routes.map((r) => r.length);
  assert(b > a);
  const t = s.place('watchtower', 18, 12);
  const long = put(s, 'null', b - 24, { route: 1 }), short = put(s, 'null', a - 26, { route: 0 });
  s.stepEnemies();
  t.stats.range = 30;
  assert.equal(s.pickTargets(t, 1)[0], long); assert(short.dist < long.dist);
});

test('hidden: only detection or a reveal lets a tower aim', () => {
  const s = make(), w = s.place('watchtower', 16, 12);
  const e = put(s, 'flaky', along(s, 16.5, 13.5));
  s.stepEnemies();
  assert.equal(s.pickTargets(w, 1).length, 0);
  s.upgrade(w.id, 2); s.upgrade(w.id, 2);
  assert.equal(s.pickTargets(w, 1)[0], e);
  const plain = s.place('watchtower', 16, 14) || s.place('watchtower', 18, 14);
  assert.equal(s.targetable(e, plain), false);
  e.revealed = 1;
  assert.equal(s.targetable(e, plain), true);
});

test('armor, until it is cracked', () => {
  const s = make(), e = put(s, 'monolith', 20);
  const hit = (dtype, st) => { const before = e.hp; s.hit(e, 20, dtype, st && stats(st)); return before - e.hp; };
  assert.equal(hit('pierce'), 2); assert.equal(hit('magic'), 10); assert.equal(hit('blast'), 20); assert.equal(hit('heavy'), 20);
  hit('blast', { sunder: 3 });
  assert.equal(hit('pierce'), 20);
});

test('regen waits for a lull and a curse stops it', () => {
  const s = make(), e = put(s, 'leak', 20);
  s.hit(e, 20, 'blast'); const low = e.hp;
  run(s, 1); assert.equal(e.hp, low);
  run(s, 2); assert(e.hp > low + 4);
  s.hit(e, 20, 'blast', stats({ curse: 9 })); const cursed = e.hp;
  run(s, 4); assert.equal(e.hp, cursed);
});

test('pops: layers come out in place, splitting ones scatter, and gold is paid', () => {
  const s = make(), e = put(s, 'monolith', 30), gold = s.gold;
  s.step(); s.hit(e, 9999, 'heavy'); s.step();
  assert.equal(s.gold, gold + 40);
  assert.deepEqual(s.enemies.map((x) => x.type).sort(), ['leak', 'leak']);
  for (const c of s.enemies) assert(Math.abs(c.dist - 30) < 1);
  for (const c of [...s.enemies]) s.hit(c, 9999, 'heavy');
  s.step();
  assert.equal(s.enemies.length, 4); assert(s.enemies.every((x) => x.type === 'null'));
  const spread = s.enemies.map((x) => x.dist);
  assert(Math.max(...spread) - Math.min(...spread) > 0.2, 'scattered');
});

test('traits given by a wave: fast', () => {
  const s = make(), a = put(s, 'null', 10), b = put(s, 'null', 10, { traits: { fast: true } });
  run(s, 2);
  assert(b.dist - 10 > (a.dist - 10) * 1.45);
  assert.equal(UK.ENEMIES.null.traits.fast, undefined, 'the type itself is untouched');
});

test('slow, stun and knockback move smoothly and wear off', () => {
  const s = make(), e = put(s, 'null', 20);
  run(s, 1); const pace = e.dist - 20;
  s.hit(e, 0.1, 'magic', stats({ slow: 0.5, slowTime: 1 }));
  let d = e.dist; run(s, 1); assert(Math.abs((e.dist - d) / pace - 0.5) < 0.05);
  d = e.dist; run(s, 1); assert((e.dist - d) / pace > 0.95);
  s.hit(e, 0.1, 'blast', stats({ knock: 1.6 })); d = e.dist;
  let biggest = 0;
  for (let i = 0; i < 60; i++) { const was = e.dist; s.step(); biggest = Math.max(biggest, Math.abs(e.dist - was)); }
  assert(biggest < 0.1, 'never teleports'); assert(e.dist < d + pace);
  s.hit(e, 0.1, 'magic', stats({ stun: 0.5 })); d = e.dist; run(s, 0.4); assert.equal(e.dist, d);
});

test('splash hits everything close, arrows stop when their pierce is spent', () => {
  const s = make(), close = [0, 0.2, 0.4].map((k) => put(s, 'leak', 30 + k)), far = put(s, 'leak', 34);
  s.stepEnemies();
  s.blast(close[1].x, close[1].y, 1, 10, { s: stats({ dtype: 'blast' }), tower: null });
  for (const e of close) assert(e.hp < e.maxHp); assert.equal(far.hp, far.maxHp);

  const q = make(), t = q.place('watchtower', 9, 14);
  // three in a line away from the tower; two pierce
  const row = [0.8, 1.5, 2.2].map((x) => { const e = put(q, 'leak', 20); e.def = { ...e.def, speed: 0 }; return e; });
  q.stepEnemies();
  for (const c of q.cells) c.length = 0;
  row.forEach((e, i) => { e.x = t.x + [0.8, 1.5, 2.2][i]; e.y = t.y; q.cells[Math.floor((e.y + 6) / 2) * 24 + Math.floor((e.x + 6) / 2)].push(e); });
  q.fire(t, { ...row[0], pace: 0 }, 0);
  const shot = q.shots[0]; shot.vx = 13; shot.vy = 0;
  for (let i = 0; i < 30; i++) q.stepShots();
  assert.deepEqual(row.map((e) => e.hp < e.maxHp), [true, true, false]);
});

test('burning ground, shards and volleys all do their damage', () => {
  const s = make(), t = s.place('trebuchet', 16, 10);
  for (const p of [0, 0, 0]) s.upgrade(t.id, p);
  for (const p of [1, 1]) s.upgrade(t.id, p);
  const at = along(s, 16.5, 13.5);
  for (let i = 0; i < 12; i++) put(s, 'leak', at - 4 + i * 0.3).traits = {};
  run(s, 8);
  assert(t.damage > 100); assert(t.pops > 0);
  const kinds = new Set(s.events.map((e) => e.type));
  assert(kinds.has('boom') && kinds.has('pop')); assert(s.events.some((e) => e.type === 'boom' && e.shard));
});

test('a spire chains, executes and buffs its neighbours', () => {
  const s = make(), a = s.place('spire', 18, 12);
  for (const p of [0, 0, 1, 1]) s.upgrade(a.id, p);
  for (let i = 0; i < 5; i++) put(s, 'leak', along(s, 18.5, 13.5) - 2 + i * 0.4);
  run(s, 4);
  assert(s.events.some((e) => e.type === 'chain'));
  const b = make(), x = b.place('spire', 18, 12), w = b.place('watchtower', 18, 14);
  for (const p of [1, 1, 1]) b.upgrade(x.id, p);
  assert.equal(w.rateBuff, 0.15);
  b.sell(x.id); assert.equal(w.rateBuff, 0);
  const e = put(b, 'leak', 30); e.hp = e.maxHp * 0.2;
  b.hit(e, e.maxHp * 0.1, 'magic', stats({ execute: 0.15 })); assert(e.dead);
});

test('a leak costs its whole contents and zero Morale ends it', () => {
  assert.equal(UK.leakCost('monolith'), 14);
  const s = make({ difficulty: 'hard' }), e = put(s, 'monolith', s.map.routes[0].length - 0.1);
  run(s, 1);
  assert(e.dead); assert.equal(s.uptime, 36); assert.equal(s.state, 'wave');
  for (let i = 0; i < 3; i++) put(s, 'monolith', s.map.routes[0].length - 0.1);
  run(s, 1);
  assert.equal(s.state, 'lost'); assert.equal(s.uptime, 0);
  const tick = s.tick; s.step(); assert.equal(s.tick, tick);
  assert.equal(s.canPlace('watchtower', 18, 14), 'over');
});

test('with nobody home the hill falls', () => {
  const s = new UK.Sim({ difficulty: 'hard', seed: 4 });
  for (let i = 0; i < 60 * 900 && s.state !== 'lost'; i++) { if (s.state === 'build') s.startWave(); s.step(); s.events.length = 0; }
  assert.equal(s.state, 'lost');
});

test('same seed and orders, same battle; another seed, another battle', () => {
  const play = (seed) => {
    const s = new UK.Sim({ seed }), bot = new UK.Bot(s);
    for (let i = 0; i < 60 * 150; i++) { if (i % 20 === 0) bot.act(); s.step(); s.events.length = 0; }
    return s.hash();
  };
  assert.equal(play(5), play(5)); assert.notEqual(play(5), play(6));
});

test('a thousand enemies step in well under a frame', () => {
  const s = make();
  for (const [x, y] of [[18, 14], [16, 12], [18, 12], [20, 11], [16, 10], [11, 7]]) s.place('watchtower', x, y);
  for (let i = 0; i < 1000; i++) { const e = put(s, 'null', 4 + (i % 500) / 10); e.hp = e.maxHp = 1e6; }
  const t = process.hrtime.bigint();
  for (let i = 0; i < 120; i++) { s.step(); s.events.length = 0; }
  const ms = Number(process.hrtime.bigint() - t) / 1e6 / 120;
  console.log(`# ${ms.toFixed(2)} ms a step with 1000 enemies`);
  assert(ms < 4);
});
