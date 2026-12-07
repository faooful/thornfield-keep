// The rest of the horde (the first four are in enemies.js, where the fields are explained). Each also says what is seen
// when it is hit and when it pops: bits (a palette ramp) and puff (a set of puffs), and a decal if it leaves one behind.
//   build(m, t, marks, other): marks holds the traits a wave gave it that show (armored, regen); other is the second twin.
//   down(m, other): how it lies when it has been felled and may get up.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2, R = UK.RAMPS, { noise } = UK, E = UK.ENEMY_ART;
  const sin = Math.sin, cos = Math.cos, max = Math.max, abs = Math.abs;
  const mottled = (ramp, base, scale = 8, amount = 0.3, spec = 0) => ({ ramp: R[ramp], base, spec, tex: (u, v, x, y, z) => (noise(x * scale + z * 3, y * scale - z * scale) - 0.5) * amount + (noise(x * scale * 3.1, z * scale * 3 + y * 5) - 0.5) * amount * 0.5 });
  const plate = { ramp: R.iron, base: 0.6, spec: 0.5, tex: (u, v, x, y, z) => (noise(x * 14, y * 14 + z * 9) - 0.5) * 0.16 };
  const flat = (ramp, base, spec = 0, glow = 0) => ({ ramp: R[ramp], base, spec, glow, tex: null });

  // bands of paper and ink that follow a coordinate: wrappings, segments
  const bands = (f, every, share, lit = 1.15) => ({ ramp: R.bone, base: 0.5, tex: null, print: (u, v, x, y, z, d, L) => { const q = f(u, v, x, y, z) / every; return q - Math.floor(q) < share ? (L > 0.62 ? 0 : 0.375) : L > lit ? 0.75 : 1; } });
  Object.assign(UK.MATERIALS, {
    plate: { ramp: R.iron, base: 0.6, tex: null, print: (u, v, x, y, z, d, L) => (L > 1.15 ? 0 : L > 0.92 ? 0.25 : L > 0.66 ? 0.625 : 0.875) },
    hound: mottled('slate', 0.5, 11, 0.34), houndDark: flat('slate', 0.26),
    ratFur: mottled('wood', 0.5, 14, 0.4), gum: flat('oxblood', 0.46),
    rot: { ramp: R.moss, base: 0.5, tex: null, print: (u, v, x, y, z, d, L) => (L > 1.1 ? 0.125 : L > 0.8 ? 0.375 : 0.625) }, shroud: bands((u, v, x, y, z) => z + x * 0.25 + y * 0.2, 0.115, 0.55),
    twinBone: { ramp: R.bone, base: 0.7, tex: null, print: (u, v, x, y, z, d, L) => (L > 0.78 ? 0 : L > 0.6 ? 0.25 : 0.5) }, twinRed: flat('oxblood', 0.5),
    hood: { ramp: R.pine, base: 0.52, tex: null }, troll: mottled('pine', 0.62, 7, 0.28, 0.1), hide: { ramp: R.skin, base: 0.8, tex: null, glow: 1 },
    page: { ramp: R.bone, base: 0.8, tex: null, print: (u, v, x, y, z, d, L) => (L > 0.7 ? 0 : 0.125) },
    clay: { ramp: R.wood, base: 0.44, tex: null, print: (u, v, x, y, z, d, L) => (L > 1.2 ? 0.75 : 1) },
    brass: { ramp: R.gold, base: 0.6, tex: null, print: (u, v, x, y, z, d, L) => (L > 0.8 ? 0 : 0.25) }, brassDark: flat('gold', 0.3, 0.4),
    grub: { ramp: R.lime, base: 0.46, tex: null, print: (u, v, x, y, z, d, L) => (L > 0.7 ? 0 : 0.25) }, shell: flat('wood', 0.42), coffer: flat('wood', 0.5),
    ledger: { ramp: R.bone, base: 0.6, tex: null, print: (u, v, x, y, z, d, L) => (((z * 15) % 1 + 1) % 1 < 0.34 ? 1 : 0) },
    vein: flat('slime', 0.8, 0, 1), lava: flat('fire', 0.9, 0, 1),
  });
  UK.inkFoe({ plate: ['mid', 0.3], rot: ['mid', 0.4], shroud: ['mid', 0.5], twinBone: ['light', 0], page: ['light', 0], hide: ['light', 0], clay: ['dark'], shell: ['dark'], brass: ['light', 0], grub: ['mid', 0.4], ledger: ['light', 0], vein: ['light', 0], lava: ['light', 0] });
  E.null.puff = 'ash'; E.null.bits = 'oxblood';
  E.flaky.puff = 'mist'; E.flaky.bits = 'ghost';
  E.leak.puff = 'slime'; E.leak.bits = 'slime'; E.leak.decal = 'puddle';
  E.monolith.puff = 'dust'; E.monolith.bits = 'slate';
  // A golem a wave gave regeneration: green veins down its slabs.
  const golem = E.monolith.build;
  E.monolith.build = (m, t, marks) => {
    golem(m, t);
    if (!marks || !marks.regen) return;
    const bob = abs(cos(t * TAU)) * 0.04;
    m.push().move(0, sin(t * TAU) * 0.02, bob).turn(sin(t * TAU) * 0.1);
    for (const k of [-1, 1]) {
      m.limb([0.31, k * 0.4, 1.06], [0.29, k * 0.28, 0.86], 0.036, 0.04, 'vein', 5); m.limb([0.29, k * 0.28, 0.86], [0.27, k * 0.33, 0.6], 0.03, 0.016, 'vein', 5);
      m.limb([-0.02, k * 0.43, 1.12], [0.06, k * 0.44, 0.84], 0.028, 0.026, 'vein', 5); m.limb([0.06, k * 0.44, 0.84], [-0.1, k * 0.38, 0.6], 0.026, 0.014, 'vein', 5); m.limb([0.04, k * 0.44, 0.95], [0.2, k * 0.43, 0.88], 0.02, 0.01, 'vein', 5);
      m.limb([-0.29, k * 0.12, 1.1], [-0.28, k * 0.26, 0.8], 0.028, 0.026, 'vein', 5); m.limb([-0.28, k * 0.26, 0.8], [-0.26, k * 0.1, 0.5], 0.026, 0.012, 'vein', 5);
    }
    m.limb([0.1, -0.3, 1.15], [-0.06, 0.2, 1.15], 0.022, 0.022, 'vein', 5);
    m.pop();
  };

  // Cold Start: a lean hound with ice down its spine from standing too long.
  E.cold = {
    frames: 8, stride: 1.05, marks: ['armored'], puff: 'mist', bits: 'ghost',
    build(m, t, marks) {
      const a = t * TAU, s = sin(a), bound = max(0, sin(a + 0.4)) * 0.07, arch = sin(a) * 0.05, armored = marks && marks.armored;
      const leg = (x, y, z, ph, back) => {
        const f = sin(a + ph), lift = max(0, cos(a + ph)) * 0.1, foot = [x + f * 0.22, y, lift], knee = [x + f * 0.07 + (back ? -0.09 : 0.05), y, (z + lift) * 0.52];
        m.limb([x, y, z], knee, 0.078, 0.046, 'hound', 6); m.limb(knee, foot, 0.042, 0.036, 'hound', 5); m.ball(foot[0] + 0.04, foot[1], foot[2] + 0.024, 0.066, 0.042, 0.032, 'houndDark', 6);
      };
      leg(0.2, 0.1, 0.32 + bound, 0.3); leg(0.2, -0.1, 0.32 + bound, 0.9); leg(-0.24, 0.1, 0.32 + bound, 3.2, true); leg(-0.24, -0.1, 0.32 + bound, 3.9, true);
      m.push().move(0, 0, bound).pitch(-s * 0.07);
      m.ball(0.16, 0, 0.38, 0.2, 0.15, 0.18, 'hound', 11); m.ball(-0.03, 0, 0.385 + arch, 0.2, 0.11, 0.125, 'hound', 10); m.ball(-0.23, 0, 0.37, 0.16, 0.135, 0.145, 'hound', 10);
      m.limb([-0.34, 0, 0.4], [-0.5, 0, 0.52 + s * 0.06], 0.05, 0.036, 'hound', 6); m.limb([-0.5, 0, 0.52 + s * 0.06], [-0.62, 0, 0.7 + s * 0.08], 0.04, 0.006, 'pale', 5);
      // ice along the spine
      if (!armored) for (let i = 0; i < 4; i++) { const x = 0.2 - i * 0.15, h = [0.24, 0.3, 0.25, 0.2][i]; m.limb([x, 0, 0.44 + (i > 0 && i < 3 ? arch : 0)], [x - 0.13, 0, 0.45 + h], 0.075, 0.004, 'pale', 5); }
      // neck, head low and forward
      m.limb([0.24, 0, 0.42], [0.42, 0, 0.54], 0.12, 0.1, 'hound', 8); m.ball(0.47, 0, 0.56, 0.13, 0.12, 0.11, 'hound', 10);
      m.push().move(0.52, 0, 0.53).pitch(0.14); m.limb([0, 0, 0.02], [0.19, 0, 0.0], 0.076, 0.056, 'hound', 7); m.limb([0.0, 0, -0.075], [0.14, 0, -0.12], 0.04, 0.026, 'houndDark', 6); m.box(0.12, 0, -0.085, 0.13, 0.07, 0.035, 'pale'); m.pop();
      for (const k of [-1, 1]) { m.ball(0.545, k * 0.085, 0.605, 0.042, 0.042, 0.04, 'eye', 7); m.limb([0.42, k * 0.08, 0.62], [0.34, k * 0.12, 0.79], 0.06, 0.004, 'hound', 5); }
      if (armored) {
        m.ball(0.15, 0, 0.41, 0.21, 0.175, 0.175, 'plate', 11); m.ball(-0.22, 0, 0.405, 0.18, 0.16, 0.15, 'plate', 11); m.ball(-0.03, 0, 0.43 + arch, 0.13, 0.125, 0.1, 'ironDark', 9);
        m.ball(0.45, 0, 0.6, 0.13, 0.128, 0.105, 'plate', 9); m.limb([0.26, 0, 0.5], [0.36, 0, 0.58], 0.13, 0.115, 'ironDark', 8);
        for (let i = 0; i < 3; i++) m.limb([0.2 - i * 0.2, 0, 0.5], [0.12 - i * 0.2, 0, 0.76], 0.05, 0.003, 'ironDark', 5);
        for (const k of [-1, 1]) for (const x of [0.2, -0.22]) m.ball(x, k * 0.15, 0.46, 0.034, 0.034, 0.034, 'dark', 5);
      }
      m.pop();
    },
  };

  // DDoS: one rat of very many, with a packet to deliver.
  E.ddos = {
    frames: 6, stride: 0.4, puff: 'ash', bits: 'wood',
    build(m, t) {
      const a = t * TAU, s = sin(a), hop = abs(cos(a)) * 0.02;
      for (const [x, y, ph] of [[0.1, 0.07, 0], [0.1, -0.07, Math.PI], [-0.1, 0.085, Math.PI], [-0.1, -0.085, 0]]) { const f = sin(a + ph) * 0.09; m.limb([x, y, 0.1 + hop], [x + f, y * 1.3, 0.0], 0.042, 0.03, 'ratFur', 5); }
      m.push().move(0, 0, hop).turn(s * 0.12);
      m.ball(-0.07, 0, 0.145, 0.17, 0.125, 0.13, 'ratFur', 10); m.ball(0.1, 0, 0.15, 0.12, 0.1, 0.1, 'ratFur', 9);
      m.ball(0.2, 0, 0.165, 0.09, 0.08, 0.08, 'ratFur', 9); m.limb([0.22, 0, 0.15], [0.35, 0, 0.12], 0.055, 0.02, 'ratFur', 6); m.ball(0.35, 0, 0.125, 0.03, 0.03, 0.028, 'pale', 5);
      for (const k of [-1, 1]) { m.ball(0.14, k * 0.1, 0.25, 0.035, 0.07, 0.075, 'ratFur', 8); m.ball(0.165, k * 0.1, 0.25, 0.025, 0.045, 0.05, 'pale', 7); m.ball(0.265, k * 0.055, 0.19, 0.036, 0.034, 0.034, 'eye', 6); }
      m.limb([-0.2, 0, 0.12], [-0.34, s * 0.06, 0.06], 0.03, 0.024, 'ratFur', 5); m.limb([-0.34, s * 0.06, 0.06], [-0.52, -s * 0.12, 0.12], 0.024, 0.018, 'ratFur', 5);
      m.push().move(-0.09, 0, 0.245).turn(0.3); m.box(0, 0, 0, 0.18, 0.16, 0.12, 'page'); m.box(0, 0, 0, 0.045, 0.17, 0.126, 'dark'); m.pop();
      m.pop();
    },
  };

  // Zombie Process: wrapped from neck to knee, shackled to the parent that never collected it.
  const zombie = (m, t, felled) => {
    const a = t * TAU, s = sin(a), c = cos(a), lurch = max(0, s) * 0.04, sway = sin(a) * 0.06;
    for (const k of [-1, 1]) {
      const f = s * k * (k > 0 ? 1 : 0.5), lift = k > 0 ? max(0, -c) * 0.07 : 0, foot = [f * 0.17 - (k < 0 ? 0.05 : 0), k * 0.1, lift];
      m.limb([0, k * 0.08, 0.32 + lurch], [foot[0], foot[1], foot[2] + 0.03], 0.08, 0.06, 'shroud', 7); m.ball(foot[0] + 0.05, foot[1], foot[2] + 0.03, 0.09, 0.055, 0.04, 'impDark', 7);
    }
    if (!felled) { m.limb([-0.08, -0.12, 0.05], [-0.34, -0.15, 0.04], 0.022, 0.022, 'iron', 5); m.ball(-0.44, -0.15, 0.1, 0.11, 0.11, 0.11, 'ironDark', 9); }
    m.push().move(0.02, sway * 0.5, lurch).pitch(0.2 + s * 0.04).roll(sway);
    m.drum(0, 0, 0.24, 0.19, 0.15, 0.22, 'shroud', 12); m.ball(0, 0, 0.48, 0.16, 0.195, 0.18, 'shroud', 12);
    m.limb([-0.12, 0.08, 0.5], [-0.28, 0.14 + s * 0.04, 0.34], 0.04, 0.03, 'page', 4); m.limb([-0.28, 0.14 + s * 0.04, 0.34], [-0.34, 0.16 - s * 0.05, 0.16], 0.034, 0.02, 'page', 4);      // a loose end
    for (const k of [-1, 1]) { const q = sin(a + k) * 0.05; m.limb([0.02, k * 0.19, 0.56], [0.24, k * 0.2, 0.53 + q], 0.062, 0.055, 'shroud', 7); m.limb([0.24, k * 0.2, 0.53 + q], [0.4, k * 0.17, 0.56 + q * 2], 0.055, 0.045, 'shroud', 7); m.ball(0.45, k * 0.17, 0.56 + q * 2, 0.065, 0.06, 0.05, 'pale', 7); m.limb([0.44, k * 0.17, 0.56 + q * 2], [0.54, k * 0.2, 0.5 + q * 2], 0.03, 0.02, 'pale', 4); }
    m.push().move(0.06, 0, 0.74).roll(0.2 + sway).pitch(-0.1);
    m.ball(0, 0, 0, 0.165, 0.16, 0.165, 'twinBone', 12);
    for (const k of [-1, 1]) m.ball(0.13, k * 0.075, 0.075, 0.05, 0.048, k > 0 ? 0.062 : 0.045, 'dark', 8);
    m.ball(0.15, 0.0, -0.05, 0.04, 0.07, 0.026, 'dark', 7);
    for (let i = 0; i < 3; i++) m.limb([-0.1, (i - 1) * 0.07, 0.1], [-0.2, (i - 1) * 0.12, 0.19], 0.035, 0.006, 'hair', 4);
    m.pop(); m.pop();
  };
  UK.MATERIALS.hair = flat('dusk', 0.18);
  E.zombie = {
    frames: 8, stride: 0.6, puff: 'ash', bits: 'moss', build: zombie,
    down(m) { m.push().move(-0.3, 0, 0.16).pitch(1.32).roll(0.25); zombie(m, 0.1, true); m.pop(); m.ball(-0.5, -0.2, 0.1, 0.11, 0.11, 0.11, 'ironDark', 8); m.limb([-0.1, -0.1, 0.05], [-0.42, -0.2, 0.05], 0.022, 0.022, 'iron', 5); },
  };

  // Race Condition: twin runners, one paper and one ink, with a baton between them and no agreement about who holds it.
  const runner = (m, t, other, still) => {
    const a = t * TAU, s = sin(a), c = cos(a), bob = abs(c) * 0.05, skin = other ? 'twinRed' : 'twinBone', trim = other ? 'pale' : 'impDark', side = other ? -1 : 1;
    for (const k of [-1, 1]) {
      const f = s * k, up = max(0, -c * k) * 0.12, hip = [0, k * 0.08, 0.36 + bob], knee = [0.08 + f * 0.14, k * 0.09, 0.22 + bob + up * 0.4], foot = [f * 0.26 - 0.02, k * 0.09, up + 0.02];
      m.limb(hip, knee, 0.075, 0.06, skin, 7); m.limb(knee, foot, 0.055, 0.045, skin, 7); m.ball(foot[0] + 0.05, foot[1], foot[2] + 0.015, 0.085, 0.05, 0.038, trim, 7);
    }
    m.push().move(0.0, 0, bob).pitch(still ? 0.1 : 0.34);
    m.drum(0, 0, 0.3, 0.13, 0.12, 0.11, trim, 10); m.ball(0, 0, 0.46, 0.115, 0.14, 0.15, skin, 11); m.ball(0.01, 0, 0.55, 0.12, 0.165, 0.1, skin, 11);
    for (const k of [-1, 1]) { const f = -s * k, el = [-0.03 + f * 0.11, k * 0.23, 0.44], h = [0.15 + f * 0.15, k * 0.19, 0.45 + f * 0.06]; m.limb([0.01, k * 0.16, 0.58], el, 0.055, 0.048, skin, 6); m.limb(el, h, 0.048, 0.042, skin, 6); if (k === side) { m.limb([h[0] - 0.14, h[1], h[2] - 0.02], [h[0] + 0.18, h[1], h[2] + 0.06], 0.045, 0.045, other ? 'pale' : 'impDark', 7); } }
    m.push().move(0.06, 0, 0.75);
    m.ball(0, 0, 0, 0.15, 0.145, 0.15, skin, 12);
    m.drum(0, 0, 0.045, 0.152, 0.146, 0.05, trim, 12);      // the headband, and its tails streaming behind
    for (const k of [-1, 1]) { m.limb([-0.1, k * 0.03, 0.06], [-0.28, k * 0.09 + s * 0.03, 0.12], 0.045, 0.04, trim, 4); m.limb([-0.28, k * 0.09 + s * 0.03, 0.12], [-0.44, k * 0.13 - s * 0.05, 0.1 + c * 0.04], 0.04, 0.008, trim, 4); }
    for (const k of [-1, 1]) m.ball(0.13, k * 0.062, -0.02, 0.03, 0.03, 0.04, other ? 'eye' : 'dark', 7);
    m.pop(); m.pop();
  };
  E.race = {
    frames: 8, stride: 0.85, others: true, puff: 'ash', bits: 'bone', build: (m, t, marks, other) => runner(m, t, other),
    down(m, other) { m.push().move(-0.28, 0, 0.12).pitch(1.45).roll(other ? -0.35 : 0.35); runner(m, 0.22, other, true); m.pop(); },
  };

  // Config Drift: a hood wrapped in settings nobody remembers changing, which are coming loose.
  E.drift = {
    frames: 8, stride: 0.7, puff: 'mist', bits: 'bone',
    build(m, t) {
      const a = t * TAU, s = sin(a), c = cos(a), bob = abs(c) * 0.035;
      for (const k of [-1, 1]) { const f = s * k, foot = [f * 0.14, k * 0.1, max(0, -c * k) * 0.06]; m.limb([0, k * 0.07, 0.26 + bob], foot, 0.065, 0.05, 'impDark', 6); m.ball(foot[0] + 0.05, foot[1], foot[2] + 0.04, 0.1, 0.06, 0.05, 'impDark', 7); }
      m.push().move(0, 0, bob).pitch(0.14).roll(s * 0.06);
      m.drum(0, 0, 0.14, 0.23, 0.14, 0.36, 'hood', 12); m.ball(0, 0, 0.5, 0.15, 0.17, 0.12, 'hood', 10);
      // sheets pinned to the cloak, each a little further from where it belongs
      for (let i = 0; i < 5; i++) {
        const q = i / 5 * TAU + 0.5 + sin(a + i) * 0.06, r = 0.215, z = 0.2 + (i * 2 % 3) * 0.08 + sin(a + i * 1.7) * 0.02;
        m.push().move(cos(q) * r, sin(q) * r, z).turn(q + Math.PI / 2).roll(0.24).pitch((i % 2 ? 1 : -1) * 0.24); m.box(0, 0, 0, 0.17, 0.016, 0.2, 'pale'); m.pop();
      }
      // and the ones that have gone
      for (let i = 0; i < 3; i++) { const f = (t + i / 3) % 1, k = 1 - f * 0.45; m.push().move(-0.22 - f * 0.26, sin(i * 2.4) * 0.16, 0.44 + f * 0.3 + sin(a + i) * 0.02).turn(i + f * 2).roll(0.5 + f).size(k); m.box(0, 0, 0, 0.17, 0.016, 0.2, 'pale'); m.pop(); }
      m.push().move(0.07, 0, 0.68);
      m.ball(-0.02, 0, 0.01, 0.175, 0.17, 0.17, 'hood', 12); m.limb([-0.06, 0, 0.12], [-0.2, s * 0.02, 0.28], 0.11, 0.07, 'hood', 7); m.limb([-0.2, s * 0.02, 0.28], [-0.34, s * 0.05, 0.22], 0.07, 0.006, 'hood', 6);
      m.ball(0.15, 0.07, 0.02, 0.045, 0.048, 0.05, 'eye', 7); m.ball(0.15, -0.07, -0.02, 0.04, 0.036, 0.038, 'eye', 7);
      m.pop();
      // a dial on a stick, pointing the wrong way
      m.limb([0.02, 0.16, 0.48], [0.12, 0.36, 0.42], 0.05, 0.042, 'impSkin', 6); m.limb([0.1, 0.38, 0.02], [0.12, 0.38, 0.6], 0.026, 0.026, 'impSkin', 5);
      m.push().move(0.12, 0.38, 0.7).turn(0.2).pitch(Math.PI / 2); m.drum(0, 0, -0.03, 0.14, 0.14, 0.06, 'pale', 14); m.pop(); m.limb([0.17, 0.38, 0.7], [0.17, 0.3, 0.78], 0.024, 0.018, 'dark', 4);
      m.pop();
    },
  };

  // Cascading Failure and what it comes apart into: cracked jars of fire, standing on one another's shoulders.
  const jar = (m, z, r, t, ph, face) => {
    m.push().move(sin(t * TAU + ph) * r * 0.12, cos(t * TAU + ph) * r * 0.1, z).roll(sin(t * TAU + ph) * 0.07).pitch(cos(t * TAU + ph) * 0.05);
    m.ball(0, 0, r * 0.82, r, r, r * 0.82, 'clay', 14); m.drum(0, 0, r * 1.4, r * 0.62, r * 0.54, r * 0.2, 'clay', 12); m.drum(0, 0, r * 1.56, r * 0.6, r * 0.64, r * 0.14, 'clay', 12); m.drum(0, 0, r * 1.7, r * 0.44, r * 0.44, r * 0.015, 'lava', 12);
    // the cracks, lit from inside
    const crack = (q, b, n, w) => { let p = [q, b]; for (let i = 0; i < n; i++) { const o = [p[0] + (i % 2 ? 0.34 : -0.26), p[1] + 0.3], at = ([u, v]) => { const k = cos(v) * r * 1.0; return [cos(u) * k, sin(u) * k, r * 0.82 + sin(v) * r * 0.82]; }; m.limb(at(p), at(o), w, w, 'lava', 5); p = o; } };
    const w = max(0.016, r * 0.05);
    if (r > 0.15) { crack(face ? 1.5 : 0.3, -0.5, 3, w); crack(face ? -1.5 : -1.4, -0.4, 3, w); crack(2.9, -0.6, 4, w); }
    if (face) { for (const k of [-1, 1]) m.limb([r * 0.86, k * r * 0.62, r * 1.22], [r * 0.95, k * r * 0.2, r * 1.0], max(0.024, r * 0.12), max(0.02, r * 0.09), 'lava', 6); m.ball(r * 0.92, 0, r * 0.56, r * 0.1, r * 0.4, r * 0.12, 'lava', 9); for (let i = -1; i <= 1; i += 2) m.box(r * 1.0, i * r * 0.18, r * 0.5, r * 0.06, r * 0.1, r * 0.2, 'clay'); }
    m.pop();
  };
  const jarLegs = (m, r, t, spread) => { const a = t * TAU; for (const k of [-1, 1]) { const f = sin(a) * k, lift = max(0, -cos(a) * k) * r * 0.3; m.limb([0, k * spread, r * 0.6], [f * r * 0.6, k * spread * 1.1, lift], r * 0.22, r * 0.2, 'ironDark', 6); m.ball(f * r * 0.6 + r * 0.18, k * spread * 1.1, lift + r * 0.12, r * 0.36, r * 0.24, r * 0.15, 'ironDark', 7); } };
  E.cascade = {
    frames: 8, stride: 0.8, puff: 'fire', bits: 'wood',
    build(m, t) { jarLegs(m, 0.26, t, 0.16); jar(m, 0.12, 0.28, t, 0, true); jar(m, 0.57, 0.215, t, 0.9, false); jar(m, 0.91, 0.165, t, 1.8, true); for (const k of [-1, 1]) { const f = sin(t * TAU) * k * 0.08; m.limb([0.04, k * 0.26, 0.42], [0.16 - f, k * 0.4, 0.28], 0.065, 0.06, 'ironDark', 6); m.ball(0.18 - f, k * 0.4, 0.26, 0.08, 0.075, 0.075, 'ironDark', 7); } },
  };
  E.failing = { frames: 8, stride: 0.62, puff: 'fire', bits: 'wood', build(m, t) { jarLegs(m, 0.2, t, 0.12); jar(m, 0.1, 0.215, t, 0, true); } };
  E.failed = { frames: 6, stride: 0.4, puff: 'fire', bits: 'wood', build(m, t) { jarLegs(m, 0.13, t, 0.075); jar(m, 0.06, 0.14, t, 0, true); } };

  // Noisy Neighbor: a troll who drums at all hours.
  E.noisy = {
    frames: 10, stride: 0.75, puff: 'dust', bits: 'moss',
    build(m, t) {
      const a = t * TAU, s = sin(a), c = cos(a), bob = abs(c) * 0.04;
      for (const k of [-1, 1]) { const f = s * k, lift = max(0, -c * k) * 0.08, foot = [f * 0.16, k * 0.17, lift]; m.limb([-0.04, k * 0.14, 0.34 + bob], foot, 0.13, 0.1, 'troll', 8); m.ball(foot[0] + 0.07, foot[1], lift + 0.05, 0.15, 0.1, 0.065, 'troll', 8); }
      m.push().move(-0.05, 0, bob).roll(s * 0.05);
      m.ball(0, 0, 0.54, 0.28, 0.31, 0.3, 'troll', 12); m.ball(-0.05, 0, 0.76, 0.23, 0.33, 0.17, 'troll', 11);
      // the drum on its belly: a white skin in a dark hoop
      m.push().move(0.3, 0, 0.46).pitch(Math.PI / 2 - 0.35); m.drum(0, 0, -0.16, 0.27, 0.27, 0.24, 'impDark', 16); m.drum(0, 0, 0.06, 0.275, 0.275, 0.05, 'dark', 16, 'dark'); m.drum(0, 0, 0.1, 0.22, 0.22, 0.015, 'hide', 16, 'hide'); m.drum(0.0, 0, 0.115, 0.06, 0.06, 0.008, 'dark', 8, 'dark'); m.pop();
      for (const k of [-1, 1]) {
        const hit = max(0, sin(a * 2 + (k > 0 ? 0 : Math.PI))), hx = 0.36 + hit * 0.04, hz = 0.76 + hit * 0.2, hy = k * (0.34 - (1 - hit) * 0.06);
        m.limb([-0.04, k * 0.32, 0.78], [0.12, k * 0.46, 0.62 + hit * 0.06], 0.11, 0.095, 'troll', 7); m.limb([0.12, k * 0.46, 0.62 + hit * 0.06], [hx, hy, hz], 0.095, 0.08, 'troll', 7); m.ball(hx, hy, hz, 0.095, 0.095, 0.095, 'troll', 8);
        m.limb([hx, hy, hz + 0.02], [hx + 0.19, hy - k * 0.12, hz - 0.1 + hit * 0.22], 0.034, 0.032, 'pale', 5); m.ball(hx + 0.2, hy - k * 0.13, hz - 0.1 + hit * 0.22, 0.068, 0.068, 0.068, 'pale', 8);
      }
      m.push().move(0.05, 0, 1.0).pitch(0.1 + s * 0.02);
      m.ball(0, 0, 0, 0.19, 0.2, 0.17, 'troll', 12); m.ball(0.1, 0, -0.08, 0.13, 0.17, 0.095, 'troll', 9); m.ball(0.17, 0, 0.05, 0.05, 0.16, 0.075, 'dark', 9);
      for (const k of [-1, 1]) { m.limb([0.19, k * 0.085, -0.13], [0.23, k * 0.1, 0.01], 0.036, 0.008, 'pale', 6); m.ball(0.215, k * 0.09, 0.055, 0.04, 0.05, 0.042, 'eye', 7); m.limb([-0.02, k * 0.16, 0.02], [-0.1, k * 0.36, 0.06], 0.075, 0.014, 'troll', 5); m.limb([-0.03, k * 0.1, 0.13], [-0.06, k * 0.2, 0.34], 0.066, 0.006, 'pale', 6); }
      m.pop(); m.pop();
    },
  };

  // Bog Behemoth: something that used to be a beetle, under everything that was going to be paid back later.
  E.debt = {
    frames: 10, stride: 0.7, puff: 'dust', bits: 'lime',
    build(m, t) {
      const a = t * TAU, n = 6, seg = (i) => 0.52 - i * 0.24;
      for (let i = 0; i < n; i++) {
        const x = seg(i), w = sin(a - i * 0.9), z = 0.22 + max(0, w) * 0.05, r = [0.21, 0.28, 0.32, 0.33, 0.29, 0.21][i];
        for (const k of [-1, 1]) { const f = sin(a - i * 0.9 + (k > 0 ? 0 : Math.PI)) * 0.08, lift = max(0, cos(a - i * 0.9 + (k > 0 ? 0 : Math.PI))) * 0.06; m.limb([x, k * r * 0.85, z], [x + f * 0.4, k * (r + 0.14), 0.22 + lift], 0.055, 0.046, 'shell', 5); m.limb([x + f * 0.4, k * (r + 0.14), 0.22 + lift], [x + f, k * (r + 0.19), lift], 0.044, 0.02, 'shell', 5); }
        m.ball(x, 0, z + 0.04, 0.12, r, 0.23, 'shell', 12);
        if (i < n - 1) m.ball(x - 0.12, 0, z + 0.03, 0.12, r * 0.92, 0.2, 'grub', 11);      // the soft pale skin between the plates
      }
      const w = max(0, sin(a)) * 0.05;
      m.push().move(0.68, 0, 0.24 + w * 0.6);
      m.ball(0, 0, 0, 0.19, 0.21, 0.18, 'shell', 11);
      for (const k of [-1, 1]) { m.ball(0.14, k * 0.11, 0.05, 0.055, 0.058, 0.058, 'eye', 8); m.limb([0.14, k * 0.1, -0.08], [0.3, k * 0.14, -0.12], 0.06, 0.05, 'pale', 6); m.limb([0.3, k * 0.14, -0.12], [0.4, k * 0.03, -0.12], 0.05, 0.008, 'pale', 6); m.limb([0.04, k * 0.06, 0.14], [0.24, k * 0.24, 0.34 + sin(a + k) * 0.03], 0.028, 0.018, 'impDark', 4); }
      m.pop();
      // what it carries: a coffer, ledgers, scrolls, and coin nobody has seen
      const sway = sin(a) * 0.025;
      m.push().move(-0.1, sway, 0.42 + w * 0.5).roll(sway);
      m.box(0.16, 0.0, 0.04, 0.32, 0.42, 0.24, 'coffer', 0.96); m.box(0.16, 0, 0.14, 0.34, 0.44, 0.045, 'pale'); m.box(0.325, 0, 0.12, 0.03, 0.1, 0.11, 'pale');
      m.push().move(-0.17, 0.02, 0.04).turn(0.25); m.box(0, 0, 0, 0.3, 0.3, 0.1, 'ledger'); m.push().turn(0.3); m.box(0, 0, 0.1, 0.27, 0.27, 0.1, 'ledger'); m.pop(); m.push().turn(-0.15); m.box(0, 0, 0.2, 0.25, 0.25, 0.1, 'ledger'); m.pop(); m.box(0, 0, 0.3, 0.28, 0.28, 0.03, 'dark'); m.pop();
      m.ball(0.16, 0, 0.3, 0.15, 0.19, 0.1, 'brass', 10);
      for (let i = 0; i < 5; i++) m.ball(0.16 + sin(i * 2.3) * 0.09, cos(i * 1.7) * 0.11, 0.36 + (i % 2) * 0.03, 0.055, 0.055, 0.03, 'brass', 7);
      m.limb([-0.2, 0.06, 0.34], [-0.24, 0.1, 0.8], 0.028, 0.026, 'impDark', 4); m.push().move(-0.24, 0.1, 0.8).turn(Math.PI / 2 + 0.4); m.box(0.13, 0, -0.17, 0.25, 0.016, 0.18, 'pale'); m.box(0.13, 0, -0.1, 0.18, 0.03, 0.04, 'dark'); m.pop();
      m.pop();
    },
  };
})(globalThis.UK = globalThis.UK || {});
