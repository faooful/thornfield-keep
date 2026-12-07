// Draws a map in node, scenery and all, pressed to ink and paper: node tests/mapshot.js out.png [map] [x y w h zoom]
require('./load.js');
const path = require('node:path');
const png = require('./png.js');

const dir = path.join(__dirname, '../src/art');
for (const f of ['palette', 'materials', 'raster', 'props', 'terrain', 'scenery']) require(`${dir}/${f}.js`);
const UK = globalThis.UK;
const [out, id = 'thornfield', ...crop] = process.argv.slice(2);
const times = {}, time = (k, fn) => { const t = Date.now(), v = fn(); times[k] = Date.now() - t; return v; };
const map = UK.compileMap(id), t = new UK.Terrain(map);
time('heights', () => t.buildHeights()); time('cast', () => t.cast()); time('paint', () => t.paint(0, t.h)); time('scatter', () => t.scatter());
const items = time('plan', () => UK.planScenery(map));
time('sprites', () => items.forEach(UK.scenerySprite));
time('shadows', () => items.forEach((i) => i.kind !== 'bridge' && t.shadow(UK.scenerySprite(i).shadow, i.x, i.y, t.heightAt(i.x, i.y))));
// everything else stands on the ground, in depth order, as the game draws it
time('stamp', () => { items.filter((i) => i.kind === 'bridge').forEach((i) => t.stamp(UK.scenerySprite(i), i.x, i.y, t.deck - 0.08)); items.filter((i) => i.kind !== 'bridge').forEach((i) => t.stamp(UK.scenerySprite(i), i.x, i.y, t.heightAt(i.x, i.y))); });
time('press', () => UK.INK.press(t.rgb, t.w, t.h, t.x0 & 3, t.y0 & 3));
console.log(items.length, 'items', JSON.stringify(times));
if (crop.length) {
  const [cx, cy, cw, ch, z] = crop.map(Number), big = new Uint8ClampedArray(cw * z * ch * z * 4);
  for (let y = 0; y < ch * z; y++) for (let x = 0; x < cw * z; x++) { const a = ((cy + (y / z | 0)) * t.w + cx + (x / z | 0)) * 4; big.set(t.rgb.subarray(a, a + 4), (y * cw * z + x) * 4); }
  png.write(out, cw * z, ch * z, big);
} else png.write(out, t.w, t.h, t.rgb);
