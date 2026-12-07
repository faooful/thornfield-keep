// Two inks and nothing between them: paper #EDE0C9 and ink #231811. Everything is drawn first as a tone,
// how much ink a spot holds in sixteenths, kept in the red and green channels (255 is bare paper, 0 solid ink). The last
// step of a frame, the press, turns tones into ink or paper with a 4 x 4 ordered dither laid on the map, so the dots of
// the ground stay put when the view pans. The press runs on the GPU in the game (src/view/render.js); UK.INK.press is the
// same rule on the CPU, for pictures in the page around the field and where WebGL is missing.
(function (UK) {
  'use strict';

  const INK = UK.INK = { paper: [237, 224, 201], ink: [35, 24, 17] };
  INK.hex = (c) => `rgb(${c.join()})`;
  // The 4 x 4 Bayer matrix, row by row: a spot of n sixteenths is ink where n is above the matrix.
  const B4 = INK.B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // The tones the art is posterized to: the reference's flat patterns and the steps round a form.
  INK.STEPS = [0, 1, 2, 4, 6, 8, 10, 12, 14, 15, 16];
  // The nearest step to x sixteenths. The GPU press does the same sum (render.js).
  const step = INK.step = (x) => (x < 0.5 ? 0 : x < 1.5 ? 1 : x < 14.5 ? UK.clamp(2 * Math.floor(x / 2 + 0.5), 2, 14) : x < 15.5 ? 15 : 16);
  const NEAR = new Uint8Array(256);
  for (let v = 0; v < 256; v++) NEAR[v] = step((255 - v) / 255 * 16);
  const post = INK.post = (n16) => Math.round(255 * (1 - n16 / 16));
  // A share of ink from 0 to 1, as the byte the art is drawn with.
  INK.tone = (d) => post(step(UK.clamp(d, 0, 1) * 16));
  // Write a tone into an RGBA picture.
  INK.put = (data, k, t) => { data[k] = data[k + 1] = data[k + 2] = t; };

  // Tones to ink and paper, in place. (x0, y0): where the picture's corner is on the dot grid. keepAlpha leaves what is
  // clear clear, for pictures that sit on the page.
  INK.press = (data, w, h, x0 = 0, y0 = 0, keepAlpha = false) => {
    const P = INK.paper, K = INK.ink;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (keepAlpha && data[i + 3] < 128) { data[i + 3] = 0; continue; }
      const c = NEAR[(data[i] + data[i + 1]) >> 1] > B4[((y + y0) & 3) << 2 | ((x + x0) & 3)] ? K : P;
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
    }
  };

  // Brightness ramps, dark to light. Nothing is shown in these colours: some small pictures (puffs, arrows, coins) are
  // still shaded along them and turned into tones by their brightness when they are packed (src/art/atlas.js).
  const hex = {
    moss: '12170f 1d2614 2b3a1a 3d4f20 536728 6c8034 8a9a45 aab45f',
    straw: '1c1a10 2e2a16 45401e 5f5828 7d7234 9c8d44 b9a95c d3c47c',
    ochre: '1d130c 332113 4e331b 6d4a26 8c6434 ab8048 c79f64 dfc089',
    slate: '14151c 22252f 343944 4a505b 636a73 80878c a0a5a5 c3c5be',
    lime: '1d1814 322a23 4b4035 675a4a 867761 a5967b c2b498 dcd1b6',
    wood: '180e0a 2b1a10 432a18 5d3c22 7a5230 976b41 b48859 cfa878',
    oxblood: '1d0709 360d10 541518 741f1f 953029 b44a38 cc6b4f e0936f',
    purple: '150a24 26123f 3b1c60 542a86 6f3dab 8a58c9 a880de c8abee',
    gold: '2b1606 4f2c0a 7a4a10 a86e1a cf962b e8bb4a f5d97a fdf0b4',
    water: '0a141d 0f222d 16343e 204a50 2f6265 4a7d7a 76a097 b1cbbd',
    bone: '2a2018 4a3d30 6e5f4b 958469 b8a789 d6c7a6 ebdfc2 f8f1dc',
    pine: '0b120f 122018 1a3022 25432c 345937 497144 648a52 86a468',
    autumn: '231006 42200a 67350e 8e5014 b36f20 d09136 e3b45a f0d38c',
    skin: '2b140d 4d2817 70402a 94603f b5805a d0a27c e4c4a0 f3e0c6',
    slime: '0d1a14 153024 1e4a33 2c6a43 448b52 6bad63 9ccb7a d0e6a3',
    ghost: '16202c 233a4a 365a68 518088 78a6a6 a5c8c0 cfe3d8 f0f8ec',
    iron: '0e0f14 1b1d25 2c3038 434850 60666c 868b8d b3b5b1 dfded4',
    fire: '3a0a06 6e1708 a82f0c d85314 f0852a f9b950 fde08c fff5d0',
    dusk: '0b0a12 14121d 1f1b2a 2c2637 3b3446 4e4658 665d6e 847b88',
  };
  const ramps = {};
  for (const name in hex) ramps[name] = hex[name].split(' ').map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
  UK.RAMPS = ramps;

  // A colour along a ramp, t from 0 (dark) to 1 (light), blended between its steps. Writes to out[0..2].
  UK.shade = (ramp, t, out) => {
    const f = (t < 0 ? 0 : t > 1 ? 1 : t) * (ramp.length - 1), i = f | 0, u = f - i;
    const a = ramp[i], b = ramp[i + 1] || a;
    out[0] = a[0] + (b[0] - a[0]) * u; out[1] = a[1] + (b[1] - a[1]) * u; out[2] = a[2] + (b[2] - a[2]) * u;
    return out;
  };

  // What the view asks for by ramp and step, in tones: the dark half of a ramp is ink, the light half paper.
  UK.css = (ramp, step, alpha = 1) => { const v = step >= 5 ? 255 : 0; return alpha === 1 ? `rgb(${v},${v},${v})` : `rgba(${v},${v},${v},${alpha})`; };
})(globalThis.UK = globalThis.UK || {});
