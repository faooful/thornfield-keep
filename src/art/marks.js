// What colour used to say, said in shapes: what ails an enemy (pips over its head), what hit it (a sign where the blow
// landed), what it bursts into, and the shield round it. All in pure ink and paper, each shape told by its outline at one
// dot to a pixel. Pips are cut by hand below: # is ink, . is paper, and every one gets a dot of paper round it.
(function (UK) {
  'use strict';

  const { INK } = UK;

  const PIPS = {
    slow: `
##.....##
###...###
.###.###.
..#####..
##..#..##
###...###
.###.###.
..#####..
...###...`,
    burn: `
    #
    ##
  # ###
 ## ###
 #######
###.####
###...##
##....##
 ##..##
  ####`,
    mark: `
    #
  #####
 ##...##
##..#..##
#..###..#
##..#..##
 ##...##
  #####
    #`,
    armor: `
#########
#.......#
#.#####.#
#.#####.#
#.#####.#
##.###.##
 ##.#.##
  ##.##
   ###`,
    sunder: `
####  ###
####.####
###..####
##..#####
####..###
####.####
 ##..###
  #.###
    ##`,
    stun: `
    #
#   #   #
 ## # ##
  #####
#########
  #####
 ## # ##
#   #   #
    #`,
    curse: `
  #####
 #######
###...###
##.....##
#.#####.#
##.....##
###...###
 #######
  #####`,
    mend: `
   ###
   #.#
   #.#
####.####
#.......#
####.####
   #.#
   #.#
   ###`,
    seen: `
   #####
 ###...###
##..###..##
#..##.##..#
##..###..##
 ###...###
   #####`,
    prime: `
  ## ##
  ## ##
##     ##
##.###.##
  #####
 #######
 #######
  ## ##`,
  };
  // where a blow lands: arrows and spears cut a nick, heavy things knock off chips, armor turns a blow aside, magic leaves
  // a star, fire a tongue of flame
  const SIGNS = {
    pierce: `
#    #
 #  #
  ##
  ##
 #  #
#    #`,
    heavy: `
  #
 ###  #
  #  ###
      #
#  ##
## ##`,
    blocked: `
#     #
 #   #
  # #
#######
#.....#
 #...#
  #.#
   #`,
    magic: `
   #
   #
  #.#
##...##
  #.#
   #
   #`,
    fire: `
   #
   ##
 # ##
 ####
##.###
##..##
 ####`,
  };

  // Characters to a picture of tones with a dot of paper round it.
  const cut = (text, halo = 1) => {
    const rows = text.split('\n').slice(1), h0 = rows.length, w0 = Math.max(...rows.map((r) => r.length)), w = w0 + halo * 2, h = h0 + halo * 2, data = new Uint8ClampedArray(w * h * 4);
    const at = (x, y) => (rows[y] && rows[y][x] ? (rows[y][x] === '#' ? 1 : rows[y][x] === '.' ? 2 : 0) : 0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = at(x - halo, y - halo);
      for (let j = -halo; !v && j <= halo; j++) for (let i = -halo; i <= halo; i++) if (at(x - halo + i, y - halo + j)) { v = 2; break; }
      if (v) { const k = (y * w + x) * 4; INK.put(data, k, v === 1 ? 0 : 255); data[k + 3] = 255; }
    }
    return { w, h, ox: w >> 1, oy: h >> 1, data, inked: true };
  };
  // A lobed cloud, n dots across. What is ours or the ground's is paper with a drawn rim and a dotted belly; what an enemy
  // bursts into is ink with a paper rim.
  const cloud = (n, seed, dark) => {
    const w = n + 2, h = n + 2, data = new Uint8ClampedArray(w * h * 4), lobes = [];
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + seed, r = 0.46 + UK.hash2(i, seed * 7 | 0, 3) * 0.14; lobes.push([Math.cos(a) * 0.42, Math.sin(a) * 0.4, r]); }
    lobes.push([0, 0, 0.6]);
    const depth = (x, y) => { let d = -9; for (const [a, b, r] of lobes) d = Math.max(d, r - Math.hypot(x - a, y - b)); return d * n / 2; };      // dots inside the edge
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = (x + 0.5 - w / 2) / (n / 2), Y = (y + 0.5 - h / 2) / (n / 2), d = depth(X, Y), k = (y * w + x) * 4;
      if (d < 0) continue;
      const low = X * 0.5 + Y, t = dark ? (d < 1.2 ? 0 : low < -0.5 ? 0.75 : 1) : d < 1.2 ? 1 : low > 0.62 ? 0.5 : low > 0.22 ? 0.25 : 0;
      INK.put(data, k, INK.tone(t)); data[k + 3] = 255;
    }
    return { w, h, ox: w >> 1, oy: h >> 1, data, inked: true };
  };
  // a tongue of flame, n dots tall: ink with a paper heart, standing on its foot
  const flame = (n) => {
    const w = (n * 0.8 | 0) + 3, h = n + 2, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const f = 1 - (y + 0.5 - 1) / n, lean = Math.sin(f * 4) * 0.12 * n * f, X = x + 0.5 - w / 2 - lean, half = (f < 0.28 ? Math.sqrt(Math.max(0, 1 - ((0.28 - f) / 0.28) ** 2)) : Math.pow(Math.max(0, (1 - f) / 0.72), 0.8)) * n * 0.36, d = half - Math.abs(X), k = (y * w + x) * 4;
      if (f > 1 || f < 0 || d < -1) continue;
      INK.put(data, k, d < 0 ? 255 : d > n * 0.13 && f < 0.52 && f > 0.1 ? 255 : 0); data[k + 3] = 255;
    }
    return { w, h, ox: w >> 1, oy: h - 2, data, inked: true };
  };
  // a drop of ink, the bits an enemy breaks into
  const drop = (n) => { const w = n + 2, data = new Uint8ClampedArray(w * w * 4); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const r = Math.hypot(x + 0.5 - w / 2, y + 0.5 - w / 2), k = (y * w + x) * 4; if (r > w / 2 + 0.2) continue; INK.put(data, k, r > n / 2 + 0.15 ? 255 : 0); data[k + 3] = 255; } return { w, h: w, ox: w >> 1, oy: w >> 1, data, inked: true }; };

  // A shield round an enemy, w by h dots from its middle: a pane of glass, drawn as a rim of ink between paper, with a
  // sheen of strokes where the light falls. The crest of it is carried by its shape alone.
  const pane = (w, h) => {
    const W = w * 2 + 5, H = h * 2 + 5, data = new Uint8ClampedArray(W * H * 4), cx = W / 2, cy = H / 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x + 0.5 - cx, Y = y + 0.5 - cy, q = Math.hypot(X / w, Y / h), g = Math.hypot(X / (w * w), Y / (h * h)) / (q || 1), d = (1 - q) / (g || 1), k = (y * W + x) * 4;      // dots inside the rim
      let v = -1;
      if (d >= -0.5 && d < 0.75) v = 0; else if (d >= -1.6 && d < 0) v = 255;
      else if (d > 2.6 && d < 5.6 && Y < -Math.abs(X) * 0.2 && X < 1 && ((x + y * 2) & 3) < 2) v = 255;
      if (v >= 0) { INK.put(data, k, v); data[k + 3] = 255; }
    }
    return { w: W, h: H, ox: W >> 1, oy: H >> 1, data, inked: true };
  };
  const panes = new Map();
  UK.shieldPane = (a, w, h) => { const key = w << 8 | h; let s = panes.get(key); if (!s) panes.set(key, s = a.atlas.add(pane(w, h))); return s; };

  // Everything above, into the atlas.
  UK.drawMarks = (a) => {
    const { fx } = a, six = (f) => Array.from({ length: 6 }, (_, i) => a.atlas.add(f(i)));
    panes.clear();
    fx.pips = Object.fromEntries(Object.entries(PIPS).map(([k, t]) => [k, a.atlas.add(cut(t))]));
    fx.signs = Object.fromEntries(Object.entries(SIGNS).map(([k, t]) => [k, a.atlas.add(cut(t))]));
    ['dust', 'smoke', 'mist', 'straw', 'foam', 'arcane'].forEach((k, j) => { fx[k] = six((i) => cloud(8 + i * 4, i * 1.3 + j, false)); });
    ['ash', 'slime'].forEach((k, j) => { fx[k] = six((i) => cloud(8 + i * 4, i * 1.7 + j * 2, true)); });
    fx.fire = six((i) => flame(8 + i * 3));
    fx.ember = [flame(5), flame(7)].map((s) => a.atlas.add(s));
    fx.drops = [2, 3, 4].map((n) => a.atlas.add(drop(n)));
  };
})(globalThis.UK = globalThis.UK || {});
