// The bosses. Big, slow, and drawn like everything else: an ink mass first, paper keylines where one part stands before
// another, and a few bare shapes (eyes, teeth, lamps, tickets) big enough to read from across the hill. Fields as in
// enemies.js and horde.js.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2, R = UK.RAMPS, { noise } = UK, E = UK.ENEMY_ART;
  const sin = Math.sin, cos = Math.cos, max = Math.max, abs = Math.abs;
  const ink = (ramp, print) => ({ ramp: R[ramp], base: 0.4, tex: null, print });
  // steps of ink by how lit a spot is: [light above, share of ink] ..., then the last
  const steps = (...s) => (u, v, x, y, z, d, L) => { for (let i = 0; i + 1 < s.length; i += 2) if (L > s[i]) return s[i + 1]; return s[s.length - 1]; };

  // Courses of black stone: solid in shade; where the light falls the joints are scratched in paper, broken here and there.
  const masonry = (bw, bh, from = 0.9) => (u, v, x, y, z, d, L) => {
    if (L < from) return 1;
    const row = Math.floor(v / bh), c = u / bw + (row & 1) * 0.5, fu = (c - Math.floor(c)) * bw, fv = v - row * bh, gone = UK.hash2(Math.floor(c), row, 5);
    if (fv < 0.028 && noise(u * 6, row * 3.1) > 0.42) return 0;
    if (fu < 0.03 && gone > 0.45) return 0;
    return L > 1.15 && gone > 0.72 ? 0.75 : 1;
  };
  Object.assign(UK.MATERIALS, {
    thunder: ink('slate', steps(1.22, 0.5, 1.02, 0.75, 0.8, 0.875, 1)), thunderTop: ink('slate', steps(1.18, 0.25, 0.98, 0.5, 0.7, 0.75, 0.875)), thunderFoot: ink('slate', () => 1),
    pagerCase: ink('bone', steps(0.66, 0, 0.25)), screen: ink('slime', () => 1), rain: ink('ghost', () => 1),
    black: ink('iron', masonry(0.27, 0.17)), blackSlab: ink('iron', steps(1.24, 0.75, 1)), char: ink('oxblood', () => 1), roofBlack: ink('slate', (u, v, x, y, z, d, L) => (L > 0.95 && ((v * 9) % 1 + 1) % 1 < 0.2 ? 0 : 1)),
    squid: ink('pine', steps(1.24, 0.375, 1.08, 0.625, 0.86, 0.8125, 1)), squidArm: ink('pine', steps(1.2, 0.5, 1.0, 0.75, 1)), wet: ink('water', () => 0.75),
  });
  const D = ['dark', 0, 1];
  UK.inkFoe({ thunder: D, thunderTop: D, thunderFoot: D, pagerCase: ['light', 0], screen: ['ink'], rain: ['ink'], black: D, blackSlab: D, char: ['ink'], roofBlack: D, squid: D, squidArm: D, wet: ['mid', 0.7] });

  // The Storm Herald: an anvil of cloud with a temper, and a swarm of storm-lanterns inside it, all lit.
  const pager = (m, x, y, z, yaw, tilt, k) => {
    m.push().move(x, y, z).turn(yaw).pitch(tilt).size(k);
    m.box(0, 0, -0.11, 0.1, 0.3, 0.24, 'pagerCase', 0.94); m.box(0.04, 0, 0.0, 0.05, 0.22, 0.09, 'screen'); m.box(0.045, 0.07, -0.08, 0.04, 0.07, 0.05, 'screen');
    m.pop();
  };
  const storm = (m, t, k, n) => {
    const a = t * TAU;
    m.push().size(k);
    const lobe = (x, y, z, r, h, i, mat) => { const q = 1 + sin(a + i * 1.9) * 0.04; m.ball(x + cos(a + i) * 0.015, y + sin(a + i * 1.3) * 0.015, z, r * q, r * q, h * q, mat, 14); };
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU + 0.39; lobe(cos(q) * 0.44, sin(q) * 0.44, 0.3 + (i & 1) * 0.07, 0.32, 0.26, i, 'thunder'); lobe(cos(q) * 0.38, sin(q) * 0.38, 0.14, 0.26, 0.2, i, 'thunderFoot'); }
    m.ball(0, 0, 0.5, 0.5, 0.5, 0.36, 'thunder', 16);
    for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + 0.1; lobe(cos(q) * 0.24, sin(q) * 0.24, 0.72 + (i % 2) * 0.05, 0.28, 0.22, i + 3, 'thunder'); }
    // the anvil on top, blown back
    lobe(-0.1, 0, 0.98, 0.42, 0.15, 1, 'thunderTop'); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + 0.5; lobe(-0.16 + cos(q) * 0.4, sin(q) * 0.38, 1.0 + (i & 1) * 0.03, 0.2, 0.11, i * 2, 'thunderTop'); }
    // a face in it: two lamps under heavy brows, and a mouth like a torn gutter
    m.push().move(0.62, 0, 0.44).pitch(-0.1);
    m.ball(-0.06, 0, 0, 0.2, 0.5, 0.3, 'thunderFoot', 14);
    for (const s of [-1, 1]) { m.push().move(0.14, s * 0.21, 0.1).roll(s * 0.4); m.ball(0, 0, 0, 0.06, 0.16, 0.1, 'eye', 12); m.ball(0.05, -s * 0.04, -0.01, 0.03, 0.045, 0.06, 'dark', 8); m.ball(0.02, 0, 0.1, 0.08, 0.17, 0.06, 'thunderFoot', 10); m.pop(); }
    m.limb([0.15, -0.27, -0.14], [0.15, 0.27, -0.14], 0.03, 0.03, 'pale', 5); for (let i = -2; i <= 2; i++) m.limb([0.15, i * 0.115, -0.13], [0.16, i * 0.115, -0.13 - 0.12 - (i & 1) * 0.04], 0.06, 0.006, 'pale', 5);
    m.pop();
    // pagers, riding round it
    for (let i = 0; i < n; i++) { const q = i / n * TAU + a / n, r = 0.82 + sin(i * 2.7) * 0.04, front = max(0, cos(q)); pager(m, cos(q) * r, sin(q) * r, 0.36 - front * 0.4 + sin(i * 1.7) * 0.1 + sin(a + i * 2) * 0.03, q, sin(i * 3.1) * 0.4, 1.0); }
    // rain, falling steadily from its belly to the road, and rags of cloud it falls from
    for (let i = 0; i < 7; i++) { const q = i * 0.9 + 0.2, r = 0.16 + (i % 3) * 0.16, l = 0.24 + (i * 7 % 4) * 0.07 + sin(a + i) * 0.03; m.limb([cos(q) * r, sin(q) * r, 0.14], [cos(q) * r * 0.86 - 0.05, sin(q) * r * 0.86, 0.14 - l], 0.14, 0.01, 'thunderFoot', 7); }
    for (let i = 0; i < 12; i++) { const q = i * 2.399, r = 0.14 + ((i * 7) % 11) / 11 * 0.5, x = cos(q) * r, y = sin(q) * r, f = (t * 2 + i * 0.37) % 1, top = 0.02 - f * 0.5, len = 0.2 + (i % 3) * 0.05; m.limb([x, y, top], [x - 0.05, y, top - len], 0.018, 0.016, 'rain', 3); }
    m.pop();
  };
  E.storm = { frames: 10, seconds: 3, puff: 'ash', bits: 'gold', build(m, t) { storm(m, t, 1.3, 9); } };
  E.squall = { frames: 8, seconds: 2.6, puff: 'ash', bits: 'gold', build(m, t) { storm(m, t, 0.95, 6); } };

  // The Eclipse: a keep like yours with nobody in it, walking. marks.plated: its armor up. marks.broken: running, and burning.
  E.outage = {
    frames: 10, stride: 1.5, marks: ['plated', 'broken'], puff: 'ash', bits: 'iron',
    build(m, t, marks = {}) {
      const a = t * TAU, s = sin(a), c = cos(a), bob = abs(c) * 0.05, sway = s * 0.045, { plated, broken } = marks;
      // legs: buttresses that learned to walk
      for (const k of [-1, 1]) {
        const f = s * k, lift = max(0, -c * k) * 0.16, foot = [f * 0.3, k * 0.33, lift], knee = [foot[0] * 0.5 + 0.06, k * 0.36, 0.38 + lift * 0.6];
        m.limb([0, k * 0.28, 0.66 + bob], knee, 0.2, 0.18, 'blackSlab', 8); m.limb(knee, [foot[0], foot[1], 0.1 + lift], 0.17, 0.18, 'blackSlab', 8);
        m.push().move(foot[0] + 0.05, foot[1], lift); m.box(0, 0, 0, 0.5, 0.38, 0.2, 'blackSlab', 0.8); for (const i of [-1, 1]) m.box(0.27, i * 0.1, 0, 0.1, 0.13, 0.1, 'pale', 0.7); m.pop();
        if (plated) m.ball(knee[0] + 0.1, knee[1], knee[2] + 0.02, 0.16, 0.16, 0.17, 'plate', 10);
      }
      m.push().move(0, sway, bob).turn(s * 0.06).roll(-sway * 0.6);
      m.box(0, 0, 0.56, 0.76, 0.9, 0.2, 'blackSlab', 1.06); m.box(0, 0, 0.74, 0.82, 0.98, 0.78, 'black', 0.92);
      // the gate hangs open, all teeth, and says nothing
      m.box(0.395, 0, 0.74, 0.06, 0.56, 0.46, 'dark', 0.94);
      for (let i = -1.5; i <= 1.5; i++) { m.limb([0.43, i * 0.13, 1.19], [0.45, i * 0.13, 1.0], 0.055, 0.006, 'pale', 5); if (abs(i) < 1) m.limb([0.45, i * 0.2, 0.74], [0.45, i * 0.2, 0.9], 0.06, 0.006, 'pale', 5); }
      if (broken) m.ball(0.4, 0, 0.86, 0.06, 0.2, 0.08, 'lava', 9);
      // two windows for eyes, the rest out
      for (const k of [-1, 1]) { m.push().move(0.39, k * 0.27, 1.38).roll(k * 0.45); m.box(0.01, 0, -0.08, 0.07, 0.3, 0.14, 'eye'); m.box(0.035, -k * 0.05, -0.08, 0.05, 0.07, 0.11, 'dark'); m.pop(); }
      for (const k of [-1, 1]) for (const i of [-1, 1]) { m.box(i * 0.19, k * 0.465, 0.94, 0.15, 0.04, 0.3, broken ? 'dark' : 'pale'); m.box(i * 0.19, k * 0.475, 0.97, 0.09, 0.04, 0.22, broken ? 'lava' : 'dark'); }
      for (const i of [-1, 1]) { m.box(-0.4, i * 0.22, 0.98, 0.04, 0.17, 0.32, broken ? 'dark' : 'pale'); m.box(-0.41, i * 0.22, 1.01, 0.04, 0.1, 0.24, broken ? 'lava' : 'dark'); }
      // battlements, one tall tower and one broken
      m.box(0, 0, 1.5, 0.88, 1.04, 0.1, 'blackSlab', 1.0);
      for (const k of [-1, 1]) { for (const i of [-1, 0, 1]) m.box(i * 0.32, k * 0.44, 1.6, 0.18, 0.14, 0.17, 'blackSlab'); for (const i of [-0.5, 0.5]) m.box(k * 0.36, i * 0.36, 1.6, 0.14, 0.18, 0.17, 'blackSlab'); }
      m.drum(-0.16, 0.3, 1.56, 0.21, 0.19, 0.62, 'black', 12); m.drum(-0.16, 0.3, 2.18, 0.26, 0.26, 0.1, 'blackSlab', 12); m.drum(-0.16, 0.3, 2.28, 0.25, 0.01, 0.52, 'roofBlack', 12); m.box(0.03, 0.3, 1.86, 0.06, 0.1, 0.2, broken ? 'lava' : 'pale');
      m.limb([-0.16, 0.3, 2.74], [-0.16, 0.3, 3.0], 0.024, 0.02, 'char', 4); m.push().move(-0.16, 0.3, 2.98).turn(Math.PI); m.at(0.17, 0, 0, () => m.cloth(0.34, 0.22, 'char', (u) => sin(a * 2 + u * 5) * 0.03 * u, 0.12)); m.pop();
      m.drum(-0.16, -0.32, 1.56, 0.21, 0.2, 0.3, 'black', 12); for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + 0.4; m.box(-0.16 + cos(q) * 0.15, -0.32 + sin(q) * 0.15, 1.84, 0.14, 0.14, 0.08 + (i * 3 % 4) * 0.07, 'blackSlab', 0.8); }
      // cables trailing behind it, pulled out of the wall
      for (let i = -1; i <= 1; i++) { const y = i * 0.28, l = 0.4 + (i & 1) * 0.16; m.limb([-0.38, y, 0.92], [-0.6, y + s * 0.04, 0.5], 0.05, 0.045, 'char', 6); m.limb([-0.6, y + s * 0.04, 0.5], [-0.66 - l * 0.6, y - s * 0.07, 0.06], 0.045, 0.04, 'char', 6); m.box(-0.7 - l * 0.6, y - s * 0.07, 0.01, 0.15, 0.11, 0.1, 'pale'); }
      // arms: gatehouse towers for fists
      for (const k of [-1, 1]) {
        const f = -s * k, el = [0.12 + f * 0.16, k * 0.74, 0.92], h = [0.3 + f * 0.22, k * 0.7, 0.66];
        m.ball(0, k * 0.58, 1.26, 0.21, 0.18, 0.22, plated ? 'plate' : 'blackSlab', 11); m.limb([0, k * 0.6, 1.22], el, 0.13, 0.12, 'blackSlab', 8); m.limb(el, h, 0.12, 0.14, 'blackSlab', 8);
        m.push().move(h[0], h[1], 0.38).turn(0.2 * k); m.box(0, 0, 0, 0.34, 0.32, 0.32, 'black', 1.06); for (let i = 0; i < 4; i++) m.box([-0.12, 0.12, 0.12, -0.12][i], [-0.11, -0.11, 0.11, 0.11][i], -0.09, 0.11, 0.11, 0.1, 'blackSlab'); m.pop();
      }
      if (plated) {      // sheets of plate, laid over the masonry and riveted
        for (const k of [-1, 1]) { for (let j = 0; j < 2; j++) m.box(0, k * 0.5, 0.78 + j * 0.36, 0.84, 0.05, 0.32, 'plate', 0.96); for (let j = 0; j < 2; j++) for (const i of [-1, 1]) m.ball(i * 0.33, k * 0.54, 0.94 + j * 0.36, 0.045, 0.03, 0.045, 'dark', 7); m.box(0.43, k * 0.4, 0.76, 0.06, 0.2, 0.5, 'plate', 0.96); }
        m.box(0.43, 0, 1.43, 0.08, 1.0, 0.14, 'plate'); m.box(-0.44, 0, 0.78, 0.05, 0.9, 0.7, 'plate', 0.96);
        for (let i = -2; i <= 2; i++) m.limb([0.44, i * 0.2, 1.56], [0.64, i * 0.22, 1.78], 0.06, 0.004, 'plate', 5);
      }
      if (broken) {      // split, and lit from inside
        for (const k of [-1, 1]) { m.limb([0.26, k * 0.46, 1.5], [0.02, k * 0.47, 1.26], 0.045, 0.045, 'lava', 5); m.limb([0.02, k * 0.47, 1.26], [0.06, k * 0.48, 0.92], 0.045, 0.03, 'lava', 5); m.limb([0.06, k * 0.48, 0.92], [-0.12, k * 0.49, 0.74], 0.03, 0.02, 'lava', 5); m.limb([0.41, k * 0.14, 1.52], [0.42, k * 0.02, 1.3], 0.035, 0.02, 'lava', 5); m.limb([-0.41, k * 0.04, 1.5], [-0.42, k * 0.06, 1.0], 0.04, 0.02, 'lava', 5); }
        for (let i = 0; i < 4; i++) { const x = -0.05 + sin(i * 2.4) * 0.22, y = cos(i * 2.4) * 0.28, q = sin(a + i * 1.7) * 0.05; m.limb([x, y, 1.58], [x - 0.03 + q, y, 1.92 + (i & 1) * 0.14 + q], 0.1, 0.006, 'lava', 7); }
      }
      m.pop();
    },
  };

  // Kraken of the Deep: a mantle hung with old wreckage, its eyes just above the water.
  const arm = (m, pts, r0, r1, n, mat = 'squidArm', suck = 0) => {
    let last = null;
    for (let i = 0; i <= n; i++) {
      const p = pts(i / n), r = UK.lerp(r0, r1, i / n);
      m.ball(p[0], p[1], p[2], r, r, r, mat, 9); if (last) m.limb(last, p, r * 1.05, r, mat, 9);
      if (suck && last && i % 2) { const dx = p[0] - last[0], dy = p[1] - last[1], l = Math.hypot(dx, dy) || 1, q = max(0.03, r * 0.4); for (const k of [-1, 1]) m.ball(p[0] - dy / l * k * r * 0.82, p[1] + dx / l * k * r * 0.82, p[2] - r * 0.34, q, q, q, 'pale', 7); }
      last = p;
    }
  };
  const ticket = (m, w = 0.2) => { m.box(0.02, 0, -0.14, 0.03, w, 0.24, 'pale'); m.box(0.04, 0, 0.0, 0.02, w * 0.6, 0.035, 'dark'); m.box(0.04, 0, -0.07, 0.02, w * 0.6, 0.035, 'dark'); };
  E.kraken = {
    frames: 10, seconds: 4.4, puff: 'foam', bits: 'slime', lazy: true,
    build(m, t) {
      const a = t * TAU, rise = sin(a) * 0.04;
      for (let i = 0; i < 28; i++) { const q = i / 28 * TAU, r = 0.88 + sin(q * 4 + a) * 0.05; m.ball(cos(q) * r, sin(q) * r, 0.0, 0.12, 0.08, 0.014, i % 3 ? 'pale' : 'wet', 7); }
      m.push().move(-0.08, 0, rise).pitch(-0.22 + sin(a) * 0.03);
      m.ball(0, 0, 0.34, 0.6, 0.6, 0.48, 'squid', 18); m.ball(-0.22, 0, 0.84, 0.54, 0.52, 0.58, 'squid', 18); m.ball(-0.42, 0, 1.3, 0.37, 0.36, 0.46, 'squid', 16); m.limb([-0.5, 0, 1.5], [-0.74, 0, 2.02], 0.27, 0.03, 'squid', 12);
      for (const k of [-1, 1]) { m.push().move(-0.52, k * 0.26, 1.34).roll(-k * 0.5); m.quad([0.1, 0, -0.3], [-0.04, k * 0.46, 0.02], [-0.2, k * 0.2, 0.46], [0, 0, 0.36], 'squid'); m.quad([0, 0, 0.36], [-0.2, k * 0.2, 0.46], [-0.04, k * 0.46, 0.02], [0.1, 0, -0.3], 'squid'); m.pop(); }
      // eyes: big, tired, and looking at the keep
      for (const k of [-1, 1]) { m.ball(0.44, k * 0.33, 0.5, 0.2, 0.22, 0.21, 'dark', 12); m.ball(0.52, k * 0.34, 0.5, 0.16, 0.18, 0.17, 'eye', 12); m.ball(0.66, k * 0.33, 0.48, 0.05, 0.12, 0.055, 'dark', 9); m.ball(0.46, k * 0.33, 0.63, 0.22, 0.23, 0.13, 'squid', 12); }
      m.limb([0.54, 0, 0.32], [0.76, 0, 0.12], 0.15, 0.02, 'pale', 8);      // the beak
      // tickets nailed to it
      for (let i = 0; i < 5; i++) { const q = -1.1 + i * 0.55, z = 0.92 + (i % 2) * 0.26, r = 0.56 - (z - 0.86) * 0.3; m.push().move(-0.24 + cos(q) * r, sin(q) * r, z).turn(q).roll(sin(i * 5) * 0.3); ticket(m); m.pop(); }
      m.pop();
      for (let i = 0; i < 6; i++) { const q = 0.5 + i * 1.02, w = sin(a + i * 1.3); arm(m, (f) => [cos(q + w * 0.06 * f) * (0.52 + f * 0.64), sin(q + w * 0.06 * f) * (0.52 + f * 0.64), 0.02 + sin(f * Math.PI) * (0.32 + w * 0.05) - (f > 0.8 ? (f - 0.8) * 0.4 : 0)], 0.14, 0.05, 9, 'squidArm', 1); }
    },
  };
  // One of its arms, reared up and laid across the road. Faces along the road, so it lies from side to side.
  E.tentacle = {
    frames: 10, seconds: 3.6, puff: 'foam', bits: 'slime', lazy: true,
    build(m, t) {
      const a = t * TAU, w = sin(a), v = cos(a);
      const path = (f) => [sin(f * 3 + a) * 0.06 * f + (f > 0.6 ? (f - 0.6) * 0.3 * w : 0), -0.62 + f * 1.24 + sin(f * 5) * 0.05, 0.02 + sin(f * Math.PI * 0.86) * (0.8 + v * 0.05) - (f > 0.82 ? (f - 0.82) * 1.2 : 0)];
      for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; m.ball(cos(q) * 0.32, -0.62 + sin(q) * 0.32, 0.03, 0.14, 0.14, 0.09, i % 3 ? 'slab' : 'pale', 7); }      // the hole it broke
      arm(m, path, 0.25, 0.08, 14, 'squidArm');
      for (let i = 1; i < 10; i++) for (const k of [-1, 1]) { const f = i / 10.5, p = path(f), r = UK.lerp(0.25, 0.08, f), q = max(0.04, r * 0.36); m.ball(p[0] + k * r * 0.86, p[1] + r * 0.05, p[2] - r * 0.3, q * 0.6, q, q, 'pale', 8); }
      const tip = path(1); arm(m, (f) => { const q = f * 4.6; return [tip[0] + (1 - cos(q)) * 0.11, tip[1] + sin(q) * 0.13 * (1 - f * 0.4) + f * 0.06, tip[2] + 0.02 + f * 0.1]; }, 0.085, 0.035, 8, 'squidArm');
      m.push().move(0.22, path(0.4)[1], path(0.4)[2] + 0.08).roll(0.3); ticket(m, 0.22); m.pop();
      const ring = path(0.6); m.push().move(ring[0], ring[1], ring[2]).roll(-Math.PI / 2 + 0.2); m.drum(0, 0, -0.04, 0.2, 0.2, 0.09, 'plate', 14); m.pop();
    },
  };
})(globalThis.UK = globalThis.UK || {});
