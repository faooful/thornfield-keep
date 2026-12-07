// Enemy models, facing +x. build(m, t) poses one moment of a walk, t from 0 to 1 and round again.
// frames: pictures per walk. stride: tiles covered by one walk cycle (it plays faster when the enemy does), or
// seconds: how long a cycle takes for something that does not walk. render: options for the renderer.
// They are cut for two inks: a solid mass first, then the few things that name it (eyes, horns, pages, cracks) left as
// bare paper, each at least two dots across, so a kind is told by its shape and by where its paper is.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2, R = UK.RAMPS, { noise } = UK;
  const sin = Math.sin, cos = Math.cos, max = Math.max, abs = Math.abs;
  const E = {};
  UK.ENEMY_ART = E;

  const bare = (ramp = 'bone') => ({ ramp: R[ramp], base: 0.9, spec: 0, glow: 1, tex: null });
  Object.assign(UK.MATERIALS, {
    // always paper, however it is lit: eyes, teeth, horns, sheets
    pale: bare(), eye: bare('gold'),
    // a wisp: paper, with a belly of dots
    wisp: { ramp: R.ghost, base: 0.7, tex: null, print: (u, v, x, y, z, d, L) => (L > 0.86 ? 0 : L > 0.62 ? 0.25 : 0.5) },
    wispTail: { ramp: R.ghost, base: 0.5, tex: null, print: (u, v, x, y, z, d, L) => (L > 1.1 ? 0.25 : L > 0.7 ? 0.5 : 0.75) },
    // an ooze: three flat tones and a window of light on it
    goo: { ramp: R.slime, base: 0.5, spec: 0.9, tex: null, print: (u, v, x, y, z, d, L) => (z < 0.1 ? 1 : L > 1.22 ? 0.125 : L > 1.0 ? 0.375 : L > 0.72 ? 0.625 : 0.875) },
    // slabs of an old cabinet: dark, a dusting of light on top, moss along the upper edges
    slab: { ramp: R.slate, base: 0.5, tex: null, print: (u, v, x, y, z, d, L) => (L > 1.2 ? (noise(x * 6 + 3, y * 6) > 0.58 ? 0.375 : 0.625) : L > 0.9 ? 0.8125 : 1) },
  });
  UK.inkFoe({ wisp: ['light', 0], wispTail: ['mid', 0.4], goo: ['mid', 0.6], slab: ['dark', 0, 1], pale: ['light', 0], eye: ['light', 0] });

  // Imps: a hunched imp with a grin, hauling a staff whose hollow arrow points at nothing.
  E.null = {
    frames: 8, stride: 0.62,
    build(m, t) {
      const s = sin(t * TAU), c = cos(t * TAU), bob = abs(c) * 0.035;
      for (const k of [-1, 1]) {
        const f = s * k, hip = [-0.02, k * 0.09, 0.2 + bob], foot = [f * 0.15, k * 0.11, max(0, -c * k) * 0.06];
        m.limb(hip, foot, 0.075, 0.05, 'impSkin', 7); m.ball(foot[0] + 0.05, foot[1], foot[2] + 0.03, 0.1, 0.06, 0.04, 'impSkin', 7);
      }
      m.push().move(-0.02, 0, bob).pitch(0.22 + s * 0.03);
      m.ball(0, 0, 0.3, 0.16, 0.17, 0.18, 'impSkin', 10);
      for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + 0.3; m.limb([cos(q) * 0.1, sin(q) * 0.1, 0.26], [cos(q) * 0.19, sin(q) * 0.19, 0.12], 0.07, 0.01, 'impSkin', 5); }      // rags
      m.pop();
      m.push().move(0.1, 0, 0.57 + bob).roll(s * 0.05);
      m.ball(0, 0, 0, 0.185, 0.195, 0.165, 'impSkin', 12);
      for (const k of [-1, 1]) {
        m.ball(0.15, k * 0.085, 0.015, 0.05, 0.056, 0.052, 'eye', 8); m.ball(0.2, k * 0.07, 0.0, 0.02, 0.022, 0.024, 'dark', 6);
        m.limb([0, k * 0.13, 0.09], [-0.03, k * 0.24, 0.2], 0.062, 0.05, 'pale', 7); m.limb([-0.03, k * 0.24, 0.2], [0.03, k * 0.24, 0.37], 0.05, 0.006, 'pale', 7);
        m.limb([-0.04, k * 0.15, -0.02], [-0.12, k * 0.32, 0.0], 0.06, 0.01, 'impSkin', 5);
      }
      m.ball(0.145, 0, -0.085, 0.05, 0.1, 0.026, 'pale', 8);      // the grin
      m.pop();
      m.limb([-0.16, 0, 0.24], [-0.32, 0.04 + s * 0.04, 0.14], 0.036, 0.024, 'impSkin', 5); m.limb([-0.32, 0.04 + s * 0.04, 0.14], [-0.42, 0.08 + s * 0.06, 0.28], 0.024, 0.02, 'impSkin', 5); m.drum(-0.42, 0.08 + s * 0.06, 0.26, 0.055, 0.0, 0.13, 'impSkin', 5);
      const ax = 0.2 - s * 0.05, ay = 0.27;
      m.limb([0.02, 0.15, 0.42 + bob], [ax, ay, 0.36 + bob], 0.052, 0.045, 'impSkin', 6); m.limb([0.02, -0.15, 0.42 + bob], [0.12 + s * 0.1, -0.21, 0.28 + bob], 0.052, 0.045, 'impSkin', 6);
      m.limb([ax - 0.1, ay, 0.0 + bob], [ax + 0.04, ay, 0.92 + bob], 0.03, 0.028, 'impSkin', 5);
      m.drum(ax + 0.04, ay, 0.9 + bob, 0.105, 0.0, 0.22, 'pale', 8);
    },
  };

  // Flaky Test: a wisp behind a mask, half pass and half fail.
  E.flaky = {
    frames: 10, seconds: 1.5,
    build(m, t) {
      const w = (k) => sin(t * TAU + k);
      for (let i = 0; i < 6; i++) {
        const f = i / 5, r = 0.21 * (1 - f * f * 0.85);
        m.ball(-f * 0.42 + w(f * 3) * 0.03 * f, w(f * 4 + 1) * 0.12 * f, 0.4 - f * 0.28, r, r * 0.98, r * 1.12, f > 0.65 ? 'wispTail' : 'wisp', 10);
      }
      for (const k of [-1, 1]) { m.limb([0.0, k * 0.17, 0.34], [0.13, k * (0.31 + w(k) * 0.02), 0.26 + w(k * 2) * 0.05], 0.065, 0.05, 'wisp', 7); m.ball(0.15, k * 0.31, 0.25 + w(k * 2) * 0.05, 0.06, 0.06, 0.055, 'wisp', 7); }
      for (let i = -1; i <= 1; i++) m.limb([-0.04, i * 0.09, 0.54], [-0.14 - abs(w(i)) * 0.04, i * 0.12, 0.78 - abs(i) * 0.1 + w(i * 2) * 0.03], 0.085, 0.006, 'wisp', 6);
      m.push().move(0.15, 0, 0.42).pitch(0.12);
      m.ball(-0.02, 0, 0, 0.07, 0.195, 0.19, 'dark', 12);
      m.ball(0, -0.08, 0, 0.075, 0.092, 0.16, 'pale', 10); m.ball(0, 0.08, 0, 0.078, 0.092, 0.16, 'impDark', 10);
      m.ball(0.06, -0.08, 0.045, 0.03, 0.035, 0.045, 'dark', 7); m.ball(0.065, 0.08, 0.045, 0.03, 0.04, 0.05, 'eye', 7);
      m.limb([0.07, -0.11, -0.06], [0.075, -0.045, -0.09], 0.018, 0.018, 'dark', 4); m.limb([0.08, 0.045, -0.05], [0.08, 0.11, -0.09], 0.022, 0.022, 'eye', 4);
      m.pop();
    },
  };

  // Memory Leak: a heaving ooze, glossy, with what it swallowed still showing.
  E.leak = {
    frames: 10, stride: 0.8,
    build(m, t) {
      const s = sin(t * TAU), c = cos(t * TAU), q = 1 + s * 0.07, p = 1 - s * 0.09;
      m.ball(-0.02, 0, 0.06, 0.46 * q, 0.44 * q, 0.1, 'goo', 16);
      m.ball(-0.02, 0, 0.22, 0.37 * q, 0.37 * q, 0.34 * p, 'goo', 16); m.ball(0.12 * q, 0, 0.3 * p, 0.26, 0.28, 0.27 * p, 'goo', 14);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.5, r = 0.42 + sin(t * TAU + i * 2) * 0.04; m.ball(cos(a) * r, sin(a) * r, 0.05, 0.11, 0.11, 0.075, 'goo', 8); }
      for (let i = 0; i < 2; i++) { const f = (t + i / 2) % 1, r = 0.07 * sin(f * Math.PI); m.ball(-0.2 + i * 0.16, 0.12 - i * 0.22, 0.46 + f * 0.1, r + 0.01, r + 0.01, r + 0.01, 'pale', 7); }
      // sockets of ink, so the eyes stand out of the gloss
      for (const k of [-1, 1]) { m.ball(0.31 * q, k * 0.13, 0.36 * p, 0.075, 0.105, 0.11, 'dark', 9); m.ball(0.355 * q, k * 0.125, 0.36 * p, 0.06, 0.08, 0.085, 'eye', 9); m.ball(0.415 * q, k * 0.11, 0.34 * p, 0.026, 0.036, 0.042, 'dark', 6); }
      m.ball(0.36 * q, 0, 0.18, 0.07, 0.19, 0.06 + c * 0.015, 'dark', 9); for (const k of [-1, 1]) m.ball(0.42 * q, k * 0.07, 0.21, 0.03, 0.03, 0.035, 'pale', 5);
      m.limb([0.02, 0.3, 0.2], [0.14, 0.42, 0.4 + s * 0.02], 0.036, 0.036, 'pale', 6); for (const k of [-1, 1]) m.ball(0.14 + k * 0.04, 0.42 - k * 0.03, 0.42 + s * 0.02, 0.05, 0.05, 0.05, 'pale', 6);
      m.limb([-0.26, -0.12, 0.3], [-0.36, -0.16, 0.66], 0.03, 0.028, 'impSkin', 5); m.push().move(-0.36, -0.16, 0.6).turn(-0.5); m.box(0, 0, 0, 0.03, 0.26, 0.16, 'pale'); m.box(0.02, 0, 0.065, 0.02, 0.17, 0.035, 'dark'); m.pop();
    },
  };

  // Legacy Monolith: a golem of stacked cabinet slabs with its lamps still lit, and nobody's permission to touch it.
  E.monolith = {
    frames: 10, stride: 1.0, marks: ['regen'],
    build(m, t) {
      const s = sin(t * TAU), c = cos(t * TAU), bob = abs(c) * 0.04, sway = s * 0.04;
      for (const k of [-1, 1]) {
        const f = s * k, lift = max(0, -c * k) * 0.1;
        m.push().move(f * 0.2, k * 0.2, lift); m.box(0.03, 0, 0, 0.36, 0.29, 0.16, 'slab', 0.9); m.pop();
        m.limb([f * 0.18, k * 0.2, 0.12 + lift], [0, k * 0.18, 0.5 + bob], 0.14, 0.14, 'slab', 4);
      }
      m.push().move(0, sway * 0.5, bob).turn(s * 0.1);
      m.box(0, 0, 0.4, 0.4, 0.5, 0.15, 'slab', 1); m.box(0, 0, 0.56, 0.52, 0.72, 0.26, 'slab', 1); m.box(0.02, 0, 0.84, 0.58, 0.88, 0.28, 'slab', 1);
      // the panel of lamps across its chest
      m.box(0.29, 0, 0.6, 0.06, 0.5, 0.44, 'dark');
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if ((i * 3 + j * 5) % 7 !== 1) m.box(0.325, -0.186 + i * 0.124, 0.645 + j * 0.135, 0.02, 0.052, 0.052, 'eye');
      m.push().move(0.12, 0, 1.12).pitch(0.1);
      m.box(0, 0, -0.02, 0.34, 0.4, 0.3, 'slab', 0.92); m.box(0.165, 0, 0.1, 0.04, 0.34, 0.1, 'dark'); for (const k of [-1, 1]) m.box(0.19, k * 0.1, 0.12, 0.03, 0.085, 0.056, 'eye'); m.box(0.05, 0, 0.28, 0.3, 0.46, 0.06, 'slab', 0.9);
      m.pop();
      m.limb([-0.16, 0.14, 1.1], [-0.2, 0.18, 1.46], 0.02, 0.016, 'impSkin', 4); m.ball(-0.2, 0.18, 1.48, 0.05, 0.05, 0.05, 'pale', 6);      // an aerial
      for (const k of [-1, 1]) {
        const f = -s * k;
        m.push().move(0, k * 0.53, 0.9); m.box(0, 0, 0, 0.36, 0.28, 0.28, 'slab', 0.92); m.pop();
        m.limb([0, k * 0.54, 0.96], [0.1 + f * 0.14, k * 0.6, 0.64], 0.13, 0.12, 'slab', 4); m.limb([0.1 + f * 0.14, k * 0.6, 0.64], [0.2 + f * 0.2, k * 0.57, 0.36], 0.12, 0.13, 'slab', 4);
        m.push().move(0.22 + f * 0.2, k * 0.57, 0.18); m.box(0, 0, 0, 0.3, 0.28, 0.26, 'slab', 0.92); m.pop();
      }
      m.pop();
    },
  };
})(globalThis.UK = globalThis.UK || {});
