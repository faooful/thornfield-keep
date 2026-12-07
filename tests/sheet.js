// A contact sheet of the art, drawn in node and pressed to ink and paper: node tests/sheet.js out.png props|towers|silhouettes|units|enemies|bosses [zoom] [one tower, every tier; or one enemy]
require('./load.js');
const fs = require('node:fs');
const path = require('node:path');
const png = require('./png.js');

const dir = path.join(__dirname, '../src/art');
for (const f of ['palette', 'materials', 'raster', 'props', 'towers', 'units', 'enemies', 'horde', 'bosses']) if (fs.existsSync(`${dir}/${f}.js`)) require(`${dir}/${f}.js`);
const UK = globalThis.UK;
const [out, what = 'props', zoom = '2', one] = process.argv.slice(2);

const sprites = [];
const ROW = process.env.ROW ? +process.env.ROW : 0;      // sprites to a row, or as many as fit
const side = { towers: 'tower', units: 'unit', enemies: 'foe', bosses: 'foe' }[what] || 'scene';
const add = (build, opts) => { const t = Date.now(), m = new UK.Mesh(); build(m); sprites.push({ ...UK.renderMesh(m, { shadow: true, side, ...opts }), ms: Date.now() - t }); };
if (what === 'props') for (const k in UK.PROPS) { for (let i = 0; i < (['oak', 'pine', 'rock'].includes(k) ? 2 : 1); i++) add((m) => UK.PROPS[k](m, new UK.Rng(i + 5), 0, {})); }
const TIERS = one ? [[0, 0, 0], ...[0, 1, 2].flatMap((p) => [1, 2, 3, 4].map((n) => [0, 0, 0].with(p, n))), [4, 2, 0], [0, 4, 2], [2, 0, 4]] : [[0, 0, 0], [4, 0, 0], [0, 4, 0], [0, 0, 4]];
// a tower as the game puts it together: the building, its moving part, and what stands before that. `flat` keeps only the silhouette.
function tower(k, tiers, flat) {
  const t = Date.now(), art = UK.TOWER_ART[k], m = new UK.Mesh(), p = new UK.Mesh();
  art.build(m, tiers); art.part(p, tiers, 0);
  const base = UK.renderMesh(m, { shadow: true, split: true, side: 'tower', ...art.render }), part = UK.renderMesh(p, { ground: false, side: 'tower', thin: true, turn: art.aims ? Math.PI / 2 : 0 }), lift = Math.round(art.height(tiers) * 39);
  const layers = [base, { ...part, oy: part.oy + lift }, ...(base.front ? [{ ...base, data: base.front }] : [])];
  const ox = Math.max(...layers.map((l) => l.ox)), oy = Math.max(...layers.map((l) => l.oy)), w = ox + Math.max(...layers.map((l) => l.w - l.ox)), h = oy + Math.max(...layers.map((l) => l.h - l.oy)), data = new Uint8ClampedArray(w * h * 4);
  for (const l of layers) for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) { const a = (j * l.w + i) * 4, b = ((j + oy - l.oy) * w + i + ox - l.ox) * 4; if (l.data[a + 3]) { for (let c = 0; c < 4; c++) data[b + c] = l.data[a + c]; if (flat && l.data[a] < 255) data[b] = data[b + 1] = data[b + 2] = 0; } }
  if (flat) for (let i = 0; i < data.length; i += 4) if (data[i + 3]) data[i] = data[i + 1] = data[i + 2] = 0;
  sprites.push({ w, h, ox, oy, data, shadow: flat ? null : base.shadow, ms: Date.now() - t });
}
if (what === 'towers') for (const k of one ? [one] : Object.keys(UK.TOWER_ART)) for (const tiers of TIERS) tower(k, tiers);
if (what === 'silhouettes') for (const tiers of [[0, 0, 0], [4, 0, 0], [0, 4, 0], [0, 0, 4]]) for (const k of Object.keys(UK.TOWER_ART)) tower(k, tiers, true);
if (what === 'units') for (const k in UK.UNIT_ART) for (const [f, d] of [[0, 1], [0, 3], [2, 0], [4, 2], [8, 1], [8, 6], [3, 4], [5, 7]]) add((m) => UK.UNIT_ART[k].build(m, f, k), { turn: d * Math.PI / 4 });
const BOSSES = ['storm', 'squall', 'outage', 'kraken', 'tentacle'];
if (what === 'enemies' || what === 'bosses') for (const k in UK.ENEMY_ART) {
  const a = UK.ENEMY_ART[k];
  if (one ? k !== one : BOSSES.includes(k) !== (what === 'bosses')) continue;
  for (let d = 0; d < 8; d++) add((m) => a.build(m, d / 8, {}, a.others && d % 2), { turn: d * Math.PI / 4, ...a.render });
  for (const mark of a.marks || []) for (let d = 1; d < 8; d += 3) add((m) => a.build(m, d / 8, { [mark]: true }), { turn: d * Math.PI / 4, ...a.render });
  if (a.down) for (let d = 1; d < 8; d += 3) add((m) => a.down(m, d & 1), { turn: d * Math.PI / 4 });
}

let x = 6, y = 6, row = 0, W = 1000 / (+zoom) * 2 | 0;
for (const [i, s] of sprites.entries()) { if (x + s.w + 30 > W || (ROW && i && i % ROW === 0)) { x = 6; y += row + 6; row = 0; } s.x = x; s.y = y; x += s.w + 34; row = Math.max(row, s.h + 8); }
const H = y + row + 6, Z = +zoom, data = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = UK.INK.tone(what === 'silhouettes' ? 0 : 0.25); data[i + 3] = 255; }
const blend = (X, Y, r, g, b, a) => { if (X < 0 || Y < 0 || X >= W || Y >= H) return; const i = (Y * W + X) * 4; data[i] += (r - data[i]) * a; data[i + 1] += (g - data[i + 1]) * a; data[i + 2] += (b - data[i + 2]) * a; };
for (const s of sprites) if (s.shadow) for (let j = 0; j < s.shadow.h; j++) for (let i = 0; i < s.shadow.w; i++) blend(s.x + s.ox - s.shadow.ox + i, s.y + s.oy - s.shadow.oy + j, 0, 0, 0, s.shadow.cover[j * s.shadow.w + i] * (side === 'foe' ? 0.25 : 0.7));
for (const s of sprites) for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const k = (j * s.w + i) * 4; if (s.data[k + 3]) blend(s.x + i, s.y + j, s.data[k], s.data[k + 1], s.data[k + 2], s.data[k + 3] / 255); }
UK.INK.press(data, W, H);
const big = new Uint8ClampedArray(W * Z * H * Z * 4);
for (let j = 0; j < H * Z; j++) for (let i = 0; i < W * Z; i++) { const a = ((j / Z | 0) * W + (i / Z | 0)) * 4, b = (j * W * Z + i) * 4; for (let c = 0; c < 4; c++) big[b + c] = data[a + c]; }
png.write(out, W * Z, H * Z, big);
console.log(`${sprites.length} sprites, ${sprites.reduce((s, p) => s + p.ms, 0)} ms, ${out}`);
