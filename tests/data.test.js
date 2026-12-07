// The data is well formed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const UK = require('./load.js');


test('towers use only known stats, cost more each tier', () => {
  for (const [type, def] of Object.entries(UK.TOWERS)) {
    assert.equal(def.paths.length, 3, type);
    for (const k in def.base) assert(k in UK.STAT_DEFAULTS, `${type} base ${k}`);
    for (const p of def.paths) {
      assert.equal(p.tiers.length, 4);
      p.tiers.forEach((t, i) => {
        if (i) assert(t.cost > p.tiers[i - 1].cost, `${t.name} costs more than the tier before`);
        for (const change of ['add', 'mul', 'set']) for (const k in t[change]) assert(k in UK.STAT_DEFAULTS, `${t.name} ${k}`);
        assert(t.add || t.mul || t.set, `${t.name} does something`);
      });
    }
    assert(UK.DAMAGE[UK.towerStats(type, [0, 0, 0]).dtype]);
  }
});

test('enemies: traits and children exist, no cycles', () => {
  for (const [type, def] of Object.entries(UK.ENEMIES)) {
    for (const k in def.traits) assert(UK.TRAITS[k], `${type} trait ${k}`);
    for (const [child, n] of def.pops) assert(UK.ENEMIES[child] && n > 0, `${type} pops ${child}`);
    assert(UK.leakCost(type) >= def.rank);
  }
});

test('waves name real enemies and real routes', () => {
  assert.equal(UK.WAVES.length, 40);
  for (const w of UK.WAVES) for (const g of w.groups) {
    assert(UK.ENEMIES[g.type]); assert(g.n > 0 && g.gap > 0 && g.at >= 0);
    for (const k in g.traits) assert(UK.TRAITS[k]);
  }
});

test('maps: square data, routes that reach the gate, room to build', () => {
  for (const id in UK.MAPS) {
    const m = UK.compileMap(id), d = m.def;
    for (const k of ['ground', 'levels']) { assert.equal(d[k].length, m.H); for (const r of d[k]) assert.equal(r.length, m.W, `${id} ${k}`); }
    const ends = m.routes.map((r) => [r.xs[r.xs.length - 1], r.ys[r.ys.length - 1]]);
    for (const e of ends) assert.deepEqual(e, ends[0]);
    for (const r of m.routes) {
      assert(r.length > 40);
      for (let i = 1; i < r.xs.length - 1; i++) assert(Math.abs(Math.hypot(r.xs[i] - r.xs[i - 1], r.ys[i] - r.ys[i - 1]) - 1 / 16) < 0.01, 'even steps');
      for (let i = 0; i < r.xs.length; i += 8) { const x = Math.floor(r.xs[i]), y = Math.floor(r.ys[i]); if (x >= 0 && y >= 0 && x < m.W && y < m.H) assert.notEqual(m.buildable[y * m.W + x], '', 'nobody builds on the road'); }
    }
    assert(m.buildable.filter((b) => !b).length > 150, 'room to build');
  }
});

test('every script index.html loads exists, and style.css fetches nothing', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) assert(fs.existsSync(path.join(__dirname, '..', src)), src);
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../style.css'), 'utf8'), /url\(|@import/);
});
