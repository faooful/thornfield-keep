// Scenery models. Each builds into a mesh with its feet at the origin; rng makes one tree differ from the next.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2;
  const P = {};

  function flag(m, x, y, z, w, h, mat, phase = 0) {
    m.at(x, y, z, () => m.turn(-Math.PI / 4).move(w / 2, 0, 0).cloth(w, h, mat, (u, v) => Math.sin(u * 5 + phase) * 0.07 * u));
  }
  UK.flag = flag;

  // The keep's emblem, a paw, laid on a hanging cloth that faces (nx, ny).
  function paw(m, x, y, z, s, mat = 'white') {
    m.push().move(x, y, z);
    m.ball(0, 0, 0, s * 0.5, s * 0.5, s * 0.42, mat, 8);
    for (let i = 0; i < 4; i++) {
      const a = -0.95 + i * 0.63;
      m.ball(Math.sin(a) * s * 0.68 * 0.7, -Math.sin(a) * s * 0.68 * 0.7, Math.cos(a) * s * 0.78, s * 0.19, s * 0.19, s * 0.22, mat, 6);
    }
    m.pop();
  }
  UK.paw = paw;

  const broadleaf = (leaf) => (m, rng) => {
    const h = rng.range(0.55, 0.8);
    m.limb([0, 0, 0], [rng.range(-0.06, 0.06), 0, h], 0.1, 0.065, 'bark', 8);
    for (let i = 0; i < 4; i++) { const a = rng.next() * TAU; m.limb([0, 0, 0.05], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.02], 0.05, 0.015, 'bark', 5); }
    const n = 5 + rng.int(3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rng.range(-0.3, 0.3), d = rng.range(0.18, 0.36), r = rng.range(0.22, 0.32);
      m.limb([0, 0, h * 0.75], [Math.cos(a) * d, Math.sin(a) * d, h + 0.2], 0.035, 0.02, 'bark', 5);
      m.clump(Math.cos(a) * d, Math.sin(a) * d, h + rng.range(0.1, 0.42), r, r * 0.78, leaf, 150, rng, 0.044);
    }
    m.clump(0, 0, h + 0.55, 0.32, 0.26, leaf, 200, rng, 0.044);
  };
  P.oak = broadleaf('leafOak');
  P.autumn = broadleaf('leafAutumn');
  P.pine = (m, rng) => {
    const h = rng.range(1.25, 1.75);
    m.limb([0, 0, 0], [0, 0, h * 0.9], 0.075, 0.02, 'bark', 7);
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1), z = 0.28 + f * (h - 0.34), r = (1 - f) * 0.42 + 0.06, n = Math.round(95 * (1 - f) + 24);
      for (let k = 0; k < n; k++) {
        const a = rng.next() * TAU, d = r * Math.sqrt(rng.range(0.15, 1.05));
        m.leaf(Math.cos(a) * d, Math.sin(a) * d, z - d * 0.5 + rng.range(-0.03, 0.06), 0.044 * rng.range(0.7, 1.2), [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.75 + rng.range(-0.3, 0.2)], 'leafPine');
      }
    }
  };
  P.dead = (m, rng) => {
    m.limb([0, 0, 0], [0.05, 0, 0.7], 0.09, 0.05, 'bark');
    for (let i = 0; i < 6; i++) {
      const a = rng.next() * TAU, z = rng.range(0.35, 0.7), e = [Math.cos(a) * 0.3, Math.sin(a) * 0.3, z + rng.range(0.2, 0.45)];
      m.limb([0.04, 0, z], e, 0.035, 0.015, 'bark', 5);
      m.limb(e, [e[0] + rng.range(-0.15, 0.15), e[1] + rng.range(-0.15, 0.15), e[2] + 0.16], 0.015, 0.006, 'bark', 4);
    }
  };
  P.bush = (m, rng) => {
    for (let i = 0; i < 3; i++) m.clump(rng.range(-0.16, 0.16), rng.range(-0.16, 0.16), 0.12, 0.16, 0.14, rng.next() < 0.5 ? 'leafOak' : 'leafPine', 40, rng, 0.05);
  };
  P.stump = (m, rng) => { m.drum(0, 0, 0, 0.17, 0.13, 0.2, 'bark', 9, 'hay'); for (let i = 0; i < 4; i++) { const a = i * 1.7; m.limb([0, 0, 0.06], [Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0], 0.06, 0.02, 'bark', 5); } m.limb([0.28, 0.2, 0.06], [-0.1, 0.36, 0.06], 0.07, 0.07, 'bark'); };
  P.rock = (m, rng) => {
    const mat = 'rock';
    const n = 3 + rng.int(3);
    for (let i = 0; i < n; i++) {
      const a = rng.next() * TAU, d = i ? rng.range(0.1, 0.32) : 0, r = i ? rng.range(0.08, 0.18) : rng.range(0.22, 0.34);
      m.push().move(Math.cos(a) * d, Math.sin(a) * d, r * 0.3).turn(rng.next() * TAU).pitch(rng.range(-0.4, 0.4));
      boulder(m, r, rng, mat);
      m.pop();
    }
    if (rng.next() < 0.7) m.clump(rng.range(-0.1, 0.1), rng.range(-0.1, 0.1), 0.26, 0.12, 0.03, 'mossy', 14, rng, 0.04);
  };
  function boulder(m, r, rng, mat) {
    const n = 7, rings = [[-0.8, 0.5], [-0.2, 1], [0.35, 0.9], [0.75, 0.5]], k = rings.map(() => Array.from({ length: n }, () => rng.range(0.75, 1.12)));
    const p = (j, i) => { const a = ((i % n) / n) * TAU, q = rings[j][1] * k[j][i % n] * r; return [Math.cos(a) * q, Math.sin(a) * q, rings[j][0] * r]; };
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) m.quad(p(j, i), p(j, i + 1), p(j + 1, i + 1), p(j + 1, i), mat);
    for (let i = 0; i < n; i++) m.tri([0, 0, r * 0.86], p(3, i), p(3, i + 1), mat);
  }
  UK.boulder = boulder;

  P.banner = (m, rng, phase = 0) => {
    m.drum(0, 0, 0, 0.14, 0.1, 0.1, 'stone', 8);
    m.limb([0, 0, 0], [0, 0, 1.75], 0.035, 0.028, 'timber'); m.ball(0, 0, 1.79, 0.055, 0.055, 0.07, 'gold', 8);
    m.limb([0.2, -0.2, 1.62], [-0.2, 0.2, 1.62], 0.022, 0.022, 'timber');
    m.at(0, 0, 1.6, () => m.turn(-Math.PI / 4).cloth(0.5, 0.92, 'cloth', (u, v) => Math.sin(v * 5 + u * 2 + phase) * 0.05 * v + 0.05, 0.2));
    paw(m, 0.07, 0.07, 1.22, 0.16);
  };
  P.milestone = (m) => { m.box(0, 0, 0, 0.26, 0.18, 0.42, 'limeMoss', 0.85); m.ball(0, 0, 0.42, 0.11, 0.08, 0.1, 'limeMoss', 8); m.box(0, 0, 0, 0.36, 0.28, 0.06, 'stone'); };
  P.column = (m, rng) => {
    const h = rng.range(0.4, 1.05);
    m.box(0, 0, 0, 0.42, 0.42, 0.1, 'limeMoss'); m.drum(0, 0, 0.1, 0.15, 0.13, h, 'limeBig', 12); m.push().move(0.02, 0, h + 0.08).pitch(0.2); m.drum(0, 0, 0, 0.14, 0.1, 0.08, 'limeMoss', 10); m.pop();
    m.push().move(0.35, 0.12, 0.1).pitch(Math.PI / 2).turn(0.4); m.drum(0, 0, 0, 0.13, 0.13, 0.22, 'limeMoss', 10); m.pop();
  };
  P.ruin = (m, rng) => {
    m.box(0, 0, 0, 1.5, 1.2, 0.07, 'stoneMoss');
    const wall = (x, y, len, alongX, hs) => hs.forEach((h, i) => { const t = (i + 0.5) / hs.length - 0.5; m.box(x + (alongX ? t * len : 0), y + (alongX ? 0 : t * len), 0, alongX ? len / hs.length + 0.01 : 0.2, alongX ? 0.2 : len / hs.length + 0.01, h, 'limeMoss'); });
    wall(0, -0.5, 1.4, true, [0.3, 0.5, 0.95, 1.2, 1.15, 0.8, 0.4]);
    wall(-0.65, 0, 1.0, false, [1.0, 1.15, 0.7, 0.45, 0.2]);
    wall(0.66, 0.1, 0.6, false, [0.5, 0.25]);
    m.push().move(0.25, 0.25, 0.1).turn(0.5); m.box(0, 0, 0, 0.3, 0.2, 0.16, 'lime'); m.pop();
    m.push().move(-0.2, 0.36, 0.08).turn(1.2); m.box(0, 0, 0, 0.22, 0.2, 0.12, 'limeMoss'); m.pop();
    m.clump(-0.6, -0.4, 1.06, 0.2, 0.12, 'leafOak', 40, rng, 0.045); m.clump(-0.62, -0.1, 0.7, 0.1, 0.25, 'leafPine', 40, rng, 0.04); m.clump(0.5, -0.46, 0.4, 0.12, 0.22, 'leafOak', 34, rng, 0.04);
  };
  P.shrine = (m) => {
    m.box(0, 0, 0, 0.7, 0.7, 0.1, 'stoneMoss'); m.box(0, 0, 0.1, 0.5, 0.5, 0.1, 'stone');
    for (const [x, y] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) m.box(x, y, 0.2, 0.08, 0.08, 0.5, 'lime');
    m.drum(0, 0, 0.7, 0.42, 0.0, 0.36, 'roofPurple', 4, 'roofPurple', true); m.ball(0, 0, 1.08, 0.05, 0.05, 0.06, 'gold', 8);
    dog(m, 0, 0, 0.2, 0.26, 'goldDark', 'gold');
  };
  // A seated dog, looking toward +x: the keep's patron.
  function dog(m, x, y, z, s, body, trim) {
    m.push().move(x, y, z).turn(Math.PI / 4).size(s);
    m.ball(-0.12, 0, 0.4, 0.42, 0.34, 0.42, body); m.ball(0.12, 0, 0.72, 0.28, 0.27, 0.42, body);
    m.ball(0.3, 0, 1.25, 0.3, 0.27, 0.27, body); m.ball(0.56, 0, 1.17, 0.2, 0.15, 0.13, body); m.ball(0.75, 0, 1.2, 0.05, 0.07, 0.05, 'dark', 6);
    for (const q of [-1, 1]) { m.push().move(0.2, q * 0.24, 1.4).roll(q * 0.3); m.ball(0, 0, -0.08, 0.12, 0.06, 0.24, body, 8); m.pop(); m.limb([0.3, q * 0.16, 0.6], [0.36, q * 0.17, 0], 0.1, 0.09, body); m.ball(-0.1, q * 0.3, 0.15, 0.3, 0.14, 0.2, body, 8); }
    m.drum(0.2, 0, 0.95, 0.27, 0.24, 0.09, trim, 12);
    m.limb([-0.5, 0, 0.3], [-0.75, 0.1, 0.65], 0.09, 0.04, body);
    m.pop();
  }
  UK.dogStatue = dog;

  P.hay = (m, rng) => { m.drum(0, 0, 0, 0.26, 0.22, 0.2, 'hay', 10); m.drum(0, 0, 0.2, 0.22, 0.02, 0.28, 'hay', 10); m.clump(0, 0, 0.14, 0.27, 0.1, 'hay', 40, rng, 0.03); };
  P.reeds = (m, rng) => { for (let i = 0; i < 16; i++) { const x = rng.range(-0.3, 0.3), y = rng.range(-0.3, 0.3), h = rng.range(0.25, 0.5), b = rng.range(-0.06, 0.06); m.limb([x, y, 0], [x + b, y - b, h], 0.014, 0.008, i % 3 ? 'leafOak' : 'reed', 3); if (i % 4 === 0) m.limb([x + b, y - b, h], [x + b, y - b, h + 0.09], 0.028, 0.024, 'bark', 5); } };
  P.barrels = (m) => { const b = (x, y, z, r) => { m.drum(x, y, z, r * 0.85, r, 0.16, 'planks', 10); m.drum(x, y, z + 0.16, r, r * 0.85, 0.16, 'planks', 10, 'timber'); m.drum(x, y, z + 0.06, r * 0.97, r * 0.97, 0.03, 'ironDark', 10); m.drum(x, y, z + 0.24, r * 0.97, r * 0.97, 0.03, 'ironDark', 10); }; b(-0.14, 0.1, 0, 0.13); b(0.16, 0.12, 0, 0.13); b(0.02, -0.16, 0, 0.13); m.box(-0.12, -0.3, 0, 0.26, 0.24, 0.22, 'planksAcross'); };
  P.fence = (m, rng, phase, p) => { const n = p.n || 2; for (let i = 0; i <= n * 2; i++) m.box(i * 0.5, 0, 0, 0.07, 0.07, 0.34 + (i % 2) * 0.04, 'timber'); for (const z of [0.12, 0.25]) m.box(n * 0.5, 0.03, z, n, 0.03, 0.05, 'oldPlanks'); };
  P.cart = (m) => {
    m.push().pitch(0.12); m.box(0, 0, 0.22, 0.8, 0.44, 0.05, 'planks'); m.box(0, 0.22, 0.27, 0.8, 0.04, 0.16, 'planksAcross'); m.box(0, -0.22, 0.27, 0.8, 0.04, 0.16, 'planksAcross'); m.box(-0.4, 0, 0.27, 0.04, 0.44, 0.16, 'planks');
    m.ball(-0.06, 0, 0.32, 0.32, 0.2, 0.16, 'hay', 10); m.limb([0.4, 0.14, 0.24], [0.95, 0.12, 0.14], 0.025, 0.02, 'timber', 5); m.limb([0.4, -0.14, 0.24], [0.95, -0.12, 0.14], 0.025, 0.02, 'timber', 5); m.pop();
    for (const y of [0.28, -0.28]) wheel(m, -0.08, y, 0.22, 0.22);
  };
  function wheel(m, x, y, z, r, axis = 'y') {
    m.push().move(x, y, z);
    if (axis === 'x') m.turn(Math.PI / 2);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU; m.limb([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(b) * r, 0, Math.sin(b) * r], 0.028, 0.028, 'timber', 5); if (i % 2 === 0) m.limb([0, 0, 0], [Math.cos(a) * r, 0, Math.sin(a) * r], 0.016, 0.016, 'planks', 4); }
    m.ball(0, 0, 0, 0.05, 0.05, 0.05, 'iron', 6);
    m.pop();
  }
  UK.wheel = wheel;
  P.tent = (m) => { m.drum(0, 0, 0, 0.52, 0.5, 0.2, 'clothBone', 10); m.drum(0, 0, 0.2, 0.56, 0.02, 0.6, 'clothRed', 10); m.limb([0, 0, 0.7], [0, 0, 1], 0.02, 0.015, 'timber', 5); flag(m, 0, 0, 1, 0.26, 0.14, 'cloth'); m.box(0.4, 0.28, 0, 0.1, 0.16, 0.2, 'dark'); };
  P.well = (m) => { m.drum(0, 0, 0, 0.3, 0.28, 0.26, 'stone', 12, 'dark'); for (const s of [-1, 1]) m.box(s * 0.26, 0, 0.2, 0.07, 0.07, 0.5, 'timber'); m.limb([-0.26, 0, 0.6], [0.26, 0, 0.6], 0.035, 0.035, 'timber'); m.gable(0, 0, 0.68, 0.74, 0.6, 0.26, 'roofSlate', true, 'timber'); };
  P.house = (m, rng, phase, p) => {
    if (p && p.rot) m.turn(-Math.PI / 2);
    m.box(0, 0, 0, 1.22, 0.96, 0.18, 'stone'); m.box(0, 0, 0.18, 1.14, 0.88, 0.5, 'plaster');
    for (const x of [-0.57, -0.2, 0.2, 0.57]) for (const y of [-0.44, 0.44]) m.box(x, y, 0.18, 0.07, 0.04, 0.5, 'timber');
    for (const y of [-0.22, 0.22, 0.44, -0.44]) for (const x of [-0.57, 0.57]) m.box(x, y, 0.18, 0.04, 0.07, 0.5, 'timber');
    for (const z of [0.2, 0.62]) { m.box(0, 0, z, 1.18, 0.92, 0.06, 'timber'); }
    m.limb([-0.2, 0.46, 0.22], [0.2, 0.46, 0.62], 0.028, 0.028, 'timber', 4);
    m.box(0.585, 0, 0, 0.03, 0.2, 0.46, 'planks'); m.box(-0.38, 0.45, 0.36, 0.16, 0.03, 0.18, 'window'); m.box(0.4, 0.45, 0.36, 0.16, 0.03, 0.18, 'window');
    m.gable(0, 0, 0.66, 1.42, 1.2, 0.66, 'thatch', true, 'plaster');
    m.box(-0.36, -0.2, 0.9, 0.2, 0.2, 0.62, 'stone'); m.box(-0.36, -0.2, 1.52, 0.14, 0.14, 0.02, 'soot');
  };
  P.mill = (m) => {
    m.drum(0, 0, 0, 0.62, 0.56, 0.5, 'limeMoss', 8, 'stone', true); m.drum(0, 0, 0.5, 0.52, 0.4, 0.9, 'plaster', 8, 'plaster', true);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; m.limb([Math.cos(a) * 0.53, Math.sin(a) * 0.53, 0.5], [Math.cos(a) * 0.41, Math.sin(a) * 0.41, 1.4], 0.03, 0.03, 'timber', 4); }
    m.drum(0, 0, 0.94, 0.485, 0.47, 0.06, 'timber', 8, 'timber', true); m.drum(0, 0, 1.4, 0.54, 0.02, 0.56, 'roofRed', 8, 'roofRed', true);
    m.box(0.5, 0.2, 0, 0.1, 0.22, 0.4, 'planks'); m.box(0.2, 0.43, 0.7, 0.14, 0.12, 0.2, 'window'); m.box(0.4, -0.1, 1.0, 0.1, 0.14, 0.18, 'window');
  };
  // The mill's wheel, drawn in steps so it can turn.
  P.millwheel = (m, rng, phase) => {
    m.push().move(0.12, 0.64, 0.36).pitch(phase).roll(0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, r = 0.46;
      m.limb([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(b) * r, 0, Math.sin(b) * r], 0.03, 0.03, 'timber', 4); m.limb([Math.cos(a) * r, 0.16, Math.sin(a) * r], [Math.cos(b) * r, 0.16, Math.sin(b) * r], 0.03, 0.03, 'timber', 4);
      m.push().pitch(-a); m.box(r, 0.08, -0.02, 0.16, 0.2, 0.03, 'planks'); m.pop();
      if (i % 3 === 0) m.limb([0, 0.08, 0], [Math.cos(a) * r, 0.08, Math.sin(a) * r], 0.026, 0.026, 'timber', 4);
    }
    m.limb([0, -0.2, 0], [0, 0.22, 0], 0.05, 0.05, 'iron'); m.pop();
  };
  P.boat = (m) => { const n = 8; for (let i = 0; i < n; i++) { const a = -0.5 + i / n, b = -0.5 + (i + 1) / n, w = (t) => 0.2 * (1 - (2 * t) ** 2) + 0.01; for (const s of [-1, 1]) m.quad([a, s * w(a), 0.16 + a * a * 0.3], [b, s * w(b), 0.16 + b * b * 0.3], [b * 0.9, s * w(b) * 0.5, -0.02], [a * 0.9, s * w(a) * 0.5, -0.02], 'planksAcross'); m.quad([a * 0.9, -w(a) * 0.5, 0], [b * 0.9, -w(b) * 0.5, 0], [b * 0.9, w(b) * 0.5, 0], [a * 0.9, w(a) * 0.5, 0], 'timber'); } m.box(0, 0, 0.1, 0.1, 0.36, 0.03, 'oldPlanks'); m.limb([-0.2, 0.1, 0.14], [0.35, -0.3, 0.2], 0.014, 0.014, 'timber', 4); };
  // A plank bridge lying along y (rot 1) or x. Walked on, so it is painted under everything else.
  P.bridge = (m, rng, phase, p) => {
    if (p && p.rot) m.turn(Math.PI / 2);
    for (let i = 0; i < 18; i++) { const x = -1.2 + i * 0.141; m.push().move(x, rng.range(-0.02, 0.02), 0.02 + rng.range(0, 0.015)); m.box(0, 0, 0, 0.125, 1.16, 0.06, i % 3 ? 'planksAcross' : 'oldPlanks'); m.pop(); }
    for (const y of [-0.6, 0.6]) { m.box(0, y, 0.02, 2.5, 0.1, 0.09, 'timber'); for (const x of [-1.15, -0.4, 0.4, 1.15]) m.box(x, y, -0.2, 0.1, 0.1, 0.52, 'timber'); m.box(0, y, 0.27, 2.4, 0.05, 0.05, 'oldPlanks'); }
  };
  // Where raiders come from: a broken arch over a hole in the world.
  P.breach = (m, rng) => {
    const A = 9;
    for (let i = 0; i < A; i++) {
      const a = Math.PI * (i / (A - 1)), r = 1.05, x = Math.cos(a) * r, z = Math.sin(a) * 1.5;
      if (i === 5) continue;
      m.push().move(x, 0, z + 0.1).pitch(-(a - Math.PI / 2) * 0.8); m.box(0, 0, -0.2, 0.44, 0.44, 0.44, 'stoneMoss', 0.94); m.pop();
    }
    for (const x of [-1.05, 1.05]) { m.box(x, 0, 0, 0.56, 0.56, 0.5, 'stoneMoss', 0.9); m.push().move(x * 1.1, 0.3, 0).turn(x); m.box(0, 0, 0, 0.3, 0.26, 0.3, 'stone', 0.8); m.pop(); }
    for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; m.limb([s * 1.2, 0.1, 0.1], [s * rng.range(0.9, 1.5), rng.range(0.2, 0.5), rng.range(0.6, 1.4)], 0.06, 0.01, 'dark', 5); }
    m.clump(-1.1, 0.1, 1.0, 0.2, 0.3, 'leafPine', 40, rng, 0.04);
    for (const x of [-0.75, 0.75]) { m.limb([x, 0.45, 0], [x, 0.45, 0.6], 0.03, 0.03, 'ironDark', 5); m.drum(x, 0.45, 0.6, 0.06, 0.13, 0.12, 'ironDark', 8, 'glowFire'); m.ball(x, 0.45, 0.74, 0.07, 0.07, 0.12, 'glowFire', 7); }
  };

  // The keep: curtain walls, a gatehouse facing +x, four round towers and the great hall behind.
  P.keep = (m, rng) => {
    const crown = (x, y, z, r, n, w = 0.2) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU; m.push().move(x + Math.cos(a) * r, y + Math.sin(a) * r, z).turn(a); m.box(0, 0, 0, 0.12, w, 0.18, 'limeBig'); m.pop(); } };
    const round = (x, y, r, h, roof, rh) => {
      m.drum(x, y, 0, r * 1.14, r * 1.02, 0.4, 'stone', 18); m.drum(x, y, 0.4, r * 1.02, r, h - 0.4, 'lime', 18);
      m.drum(x, y, h, r, r * 1.18, 0.14, 'limeBig', 18); m.drum(x, y, h + 0.14, r * 1.18, r * 1.18, 0.12, 'limeBig', 18, 'stone'); crown(x, y, h + 0.26, r * 1.08, 10);
      if (roof) { m.drum(x, y, h + 0.26, r * 0.86, r * 0.84, 0.34, 'lime', 16); m.drum(x, y, h + 0.56, r * 1.12, 0.02, rh, 'roofPurple', 18); m.limb([x, y, h + 0.5 + rh], [x, y, h + 0.95 + rh], 0.024, 0.016, 'timber', 5); m.ball(x, y, h + 0.98 + rh, 0.04, 0.04, 0.05, 'gold', 6); flag(m, x, y, h + 0.92 + rh, 0.4, 0.2, 'cloth', x * 3); }
      for (const a of [0.2, 1.35]) { m.push().move(x, y, h * 0.62).turn(a); m.box(r * 0.99, 0, 0, 0.06, 0.08, 0.28, 'dark'); m.pop(); }
    };
    const curtain = (x, y, len, alongX, h) => {
      m.box(x, y, 0, alongX ? len : 0.46, alongX ? 0.46 : len, 0.3, 'stone', 0.97); m.box(x, y, 0.3, alongX ? len : 0.4, alongX ? 0.4 : len, h - 0.3, 'lime');
      const n = Math.round(len / 0.3);
      for (let i = 0; i < n; i++) if (i % 2 === 0) for (const s of [-0.16, 0.16]) { const t = (i + 0.5) / n * len - len / 2; m.box(x + (alongX ? t : s), y + (alongX ? s : t), h, alongX ? 0.26 : 0.1, alongX ? 0.1 : 0.26, 0.16, 'limeBig'); }
    };
    curtain(0, -1.9, 3.8, true, 1.2); curtain(-1.9, 0, 3.8, false, 1.2); curtain(0, 1.9, 3.8, true, 1.2); curtain(1.9, -1.15, 1.5, false, 1.2); curtain(1.9, 1.15, 1.5, false, 1.2);
    // great hall and its tower
    m.box(-0.5, -0.5, 0, 2.0, 1.7, 1.75, 'limeBig', 0.98); m.gable(-0.5, -0.5, 1.75, 2.2, 1.95, 0.95, 'roofPurple', true, 'lime');
    for (let i = 0; i < 4; i++) { m.box(-1.2 + i * 0.46, 0.36, 0.9, 0.16, 0.06, 0.5, 'window'); m.box(-1.43 + i * 0.46, 0.4, 0, 0.12, 0.14, 1.5, 'limeBig', 0.8); }
    m.box(0.49, -0.5, 1.0, 0.06, 0.26, 0.6, 'window');
    m.box(-0.9, -0.9, 0, 1.05, 1.05, 3.1, 'lime', 0.96); m.box(-0.9, -0.9, 3.1, 1.2, 1.2, 0.16, 'limeBig');
    for (let i = 0; i < 16; i++) { const s = (i >> 2), t = -0.45 + (i & 3) * 0.3; const [x, y] = [[t, 0.56], [t, -0.56], [0.56, t], [-0.56, t]][s]; m.box(-0.9 + x, -0.9 + y, 3.26, 0.15, 0.15, 0.16, 'limeBig'); }
    m.drum(-0.9, -0.9, 3.26, 0.66, 0.02, 1.15, 'roofPurple', 4, 'roofPurple', true); m.limb([-0.9, -0.9, 4.3], [-0.9, -0.9, 5.0], 0.03, 0.02, 'timber', 5); m.ball(-0.9, -0.9, 5.03, 0.06, 0.06, 0.07, 'gold', 8); flag(m, -0.9, -0.9, 4.96, 0.66, 0.32, 'cloth', 1);
    for (const [x, y] of [[-0.9, -0.36], [-0.36, -0.9]]) { m.box(x, y, 2.4, x > -0.5 ? 0.06 : 0.14, x > -0.5 ? 0.14 : 0.06, 0.36, 'window'); }
    m.at(-0.9, -0.34, 2.3, () => m.cloth(0.5, 1.0, 'cloth', (u, v) => 0.02 + Math.sin(v * 4) * 0.015, 0.16)); paw(m, -0.86, -0.3, 1.86, 0.17);
    round(-1.9, -1.9, 0.46, 1.9, true, 0.95); round(1.9, -1.9, 0.46, 1.6, true, 0.85); round(-1.9, 1.9, 0.46, 1.6, true, 0.85); round(1.9, 1.9, 0.5, 1.75, true, 0.95);
    // gatehouse
    for (const y of [-0.62, 0.62]) { m.drum(1.95, y, 0, 0.36, 0.33, 1.75, 'lime', 14); m.drum(1.95, y, 1.75, 0.33, 0.42, 0.12, 'limeBig', 14); m.drum(1.95, y, 1.87, 0.42, 0.42, 0.1, 'limeBig', 14, 'stone'); crown(1.95, y, 1.97, 0.36, 8, 0.14); m.push().move(1.95, y, 1.0); m.box(0.33, 0.05, 0, 0.05, 0.07, 0.24, 'dark'); m.pop(); }
    m.box(1.9, 0, 0.95, 0.62, 1.0, 0.62, 'limeBig'); for (let i = 0; i < 4; i++) m.box(2.15, -0.36 + i * 0.24, 1.57, 0.12, 0.13, 0.16, 'limeBig');
    m.box(2.02, 0, 0, 0.3, 0.72, 0.95, 'dark'); for (let i = 0; i < 5; i++) m.box(2.19, -0.26 + i * 0.13, 0.42, 0.03, 0.03, 0.54, 'iron'); m.box(2.2, 0, 0.6, 0.03, 0.66, 0.03, 'iron'); m.box(2.2, 0, 0.8, 0.03, 0.66, 0.03, 'iron');
    m.push().move(2.24, 0, 1.5).turn(Math.PI / 2); m.cloth(0.42, 0.5, 'cloth', (u, v) => -0.02, 0.12); m.pop(); paw(m, 2.28, 0, 1.27, 0.12);
  };

  UK.PROPS = P;
})(globalThis.UK = globalThis.UK || {});
