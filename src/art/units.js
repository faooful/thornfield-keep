// The keep's own people: spearmen, captains, knights, scouts and dogs. Like enemies they face +x. build(m, frame, kind)
// poses one picture: frame 0 stands, 1 to 6 walk, 7 to 9 strike.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2;
  const U = {};
  UK.UNIT_ART = U;
  UK.UNIT_FRAMES = 10;
  const gait = (f) => (f >= 1 && f <= 6 ? (f - 1) / 6 * TAU : null);

  // Told apart by head and hands: a brimmed hat and a spear, a plume and a pennon, a bucket helm and a sword, a hood and a lamp.
  function man(m, f, kind) {
    const g = gait(f), s = g === null ? 0 : Math.sin(g), c = g === null ? 0 : Math.cos(g), bob = g === null ? 0 : Math.abs(c) * 0.02;
    const thrust = f === 7 ? -0.1 : f === 8 ? 0.2 : f === 9 ? 0.1 : 0;
    const knight = kind === 'knight', captain = kind === 'captain', scout = kind === 'scout';
    m.size(knight ? 1.22 : captain ? 1.3 : 1.12);
    for (const k of [-1, 1]) {
      const fwd = s * k * 0.12;
      m.limb([0, k * 0.065, 0.24 + bob], [fwd, k * 0.07, Math.max(0, -c * k) * 0.04 + 0.02], 0.055, 0.05, 'kInk', 6);
    }
    m.push().move(0, 0, bob).pitch(thrust * 0.5);
    if (captain || knight) m.piece(() => m.push().move(-0.11, 0, 0.48).turn(Math.PI / 2).cloth(0.27, 0.4, captain ? 'kStripe' : 'kFlag', (u, v) => 0.03 + v * 0.07 + Math.sin(v * 4 + (g || 0)) * 0.02, 0.06).pop());
    m.piece(() => { m.drum(0, 0, 0.18, 0.145, 0.11, 0.14, scout ? 'kInk' : 'kCoat', 10); m.drum(0, 0, 0.32, 0.11, 0.12, 0.15, scout ? 'kInk' : 'kCoat', 10); m.ball(0, 0, 0.47, 0.12, 0.13, 0.05, scout ? 'kInk' : 'kCoat', 10); });
    m.drum(0, 0, 0.3, 0.122, 0.122, 0.04, scout ? 'kCoat' : 'kInk', 10);
    // head
    m.piece(() => m.ball(0.01, 0, 0.58, 0.085, 0.083, 0.09, 'kCoat', 10));
    if (knight) { m.piece(() => m.drum(0, 0, 0.5, 0.11, 0.1, 0.2, 'kCoat', 12)); m.box(0.07, 0, 0.6, 0.09, 0.15, 0.035, 'kInk'); m.piece(() => { m.limb([-0.01, 0, 0.7], [-0.09, 0, 0.84], 0.035, 0.07, 'kFlag', 7); }); }
    else if (scout) m.piece(() => { m.drum(-0.02, 0, 0.5, 0.135, 0.015, 0.28, 'kCoat', 9); });
    else {
      m.piece(() => { m.drum(0, 0, 0.61, 0.155, 0.13, 0.03, captain ? 'kCoat' : 'kInk', 14); m.ball(0, 0, 0.64, 0.09, 0.09, 0.08, captain ? 'kCoat' : 'kInk', 10); });
      if (captain) m.piece(() => { m.limb([-0.01, 0, 0.7], [-0.04, 0, 0.82], 0.03, 0.06, 'kInk', 7); m.ball(-0.07, 0, 0.83, 0.08, 0.055, 0.06, 'kInk', 8); });
    }
    // shield arm and weapon arm
    if (!scout) {
      m.push().move(0.15, 0.15, 0.36).turn(0.3);
      if (knight) { m.piece(() => m.ball(0, 0, 0.0, 0.04, 0.14, 0.19, 'kInk', 12)); m.piece(() => m.ball(0.03, 0, 0.02, 0.03, 0.075, 0.12, 'kCoat', 10)); m.ball(0.055, 0, 0.02, 0.025, 0.025, 0.1, 'kInk', 7); }
      else { m.piece(() => m.ball(0, 0, 0, 0.04, 0.15, 0.15, 'kInk', 14)); m.piece(() => m.ball(0.03, 0, 0, 0.03, captain ? 0.105 : 0.07, captain ? 0.105 : 0.07, 'kCoat', 12)); if (captain) m.ball(0.055, 0, 0, 0.03, 0.05, 0.05, 'kInk', 8); }
      m.pop();
    } else { m.limb([0, 0.11, 0.45], [0.16, 0.14, 0.44], 0.04, 0.034, 'kInk', 6); m.piece(() => m.box(0.17, 0.14, 0.25, 0.11, 0.11, 0.14, 'kGilt')); m.drum(0.17, 0.14, 0.39, 0.09, 0.02, 0.06, 'kInk', 6); }
    m.piece(() => m.limb([0.0, -0.13, 0.45], [0.1 + thrust, -0.16, 0.36], 0.045, 0.04, 'kCoat', 6));
    const hx = 0.1 + thrust, up = f >= 7 ? 0.05 : scout ? 1.2 : 0.95;
    const tip = [hx + Math.cos(up) * 0.46, -0.16, 0.36 + Math.sin(up) * 0.46], butt = [hx - Math.cos(up) * 0.36, -0.16, Math.max(0.02, 0.36 - Math.sin(up) * 0.36)];
    if (knight) {        // a longsword
      m.piece(() => m.limb([hx, -0.16, 0.36], [hx + Math.cos(up) * 0.56, -0.16, 0.36 + Math.sin(up) * 0.56], 0.045, 0.02, 'kGilt', 5)); m.limb([hx + 0.04, -0.26, 0.4], [hx + 0.04, -0.06, 0.4], 0.03, 0.03, 'kInk', 5);
    } else {
      m.limb(butt, tip, 0.028, 0.028, 'kStroke', 5);
      m.piece(() => m.limb(tip, [tip[0] + Math.cos(up) * 0.2, tip[1], tip[2] + Math.sin(up) * 0.2], 0.06, 0.004, 'kGilt', 6));
      if (captain) m.piece(() => m.push().move(tip[0] - Math.cos(up) * 0.16, -0.16, tip[2] - Math.sin(up) * 0.06).move(-0.12, 0, 0).cloth(0.24, 0.17, 'kFlag', (u) => Math.sin(u * 5 + (g || 0)) * 0.03).pop());
    }
    m.pop();
  }
  for (const k of ['spearman', 'captain', 'knight', 'scout']) U[k] = { build: man };

  // Every dog is paper with ink ears and a saddle; a collar of spikes, a lamp, a cape or sheer size says which it is.
  const COATS = {
    dog: { size: 1.08 },
    hound: { size: 1.14, collar: true, spikes: true },
    seer: { size: 1.12, collar: true, lamp: true },
    prime: { size: 1.3, collar: true, lamp: true, cape: 'kCheck' },
    alpha: { size: 1.85, collar: true, spikes: true, cape: 'kStripe' },
  };
  function dog(m, f, kind) {
    const k = COATS[kind], g = gait(f), run = g !== null, s = run ? Math.sin(g) : 0, c = run ? Math.cos(g) : 0, bite = f === 7 ? -0.06 : f === 8 ? 0.12 : f === 9 ? 0.06 : 0;
    const lift = run ? 0.03 + Math.max(0, c) * 0.06 : 0;
    m.size(k.size);
    for (const [x, y, ph] of [[0.17, 0.08, 0], [0.17, -0.08, 0.5], [-0.17, 0.085, Math.PI], [-0.17, -0.085, Math.PI + 0.5]]) {
      const q = run ? Math.sin(g + ph) * 0.16 : 0, up = run ? Math.max(0, Math.cos(g + ph)) * 0.07 : 0;
      m.limb([x, y, 0.23 + lift], [x + q * 0.5 - 0.02, y, 0.12 + up], 0.06, 0.038, 'kCoat', 6); m.limb([x + q * 0.5 - 0.02, y, 0.12 + up], [x + q + 0.01, y, 0.02 + up], 0.036, 0.03, 'kCoat', 6);
      m.ball(x + q + 0.035, y, 0.03 + up, 0.055, 0.04, 0.032, 'kCoat', 6);
    }
    m.push().move(bite, 0, lift).pitch(run ? -s * 0.1 : bite);
    m.limb([-0.2, 0, 0.27], [0.17, 0, 0.3], 0.105, 0.125, 'kCoat', 9); m.ball(-0.2, 0, 0.27, 0.11, 0.11, 0.105, 'kCoat', 9); m.ball(0.17, 0, 0.3, 0.135, 0.125, 0.135, 'kCoat', 9); m.ball(0.19, 0, 0.25, 0.1, 0.09, 0.1, 'kGilt', 8);
    m.ball(-0.05, 0.02, 0.345, 0.16, 0.1, 0.06, 'kPatch', 8);
    if (k.cape) m.piece(() => m.push().move(-0.03, 0, 0.32).drum(0, 0, 0, 0.01, 0.01, 0.001, 'kInk', 4).pop().push().move(-0.04, 0, 0.3).size(1.35, 0.95, 1).drum(0, 0, -0.1, 0.17, 0.16, 0.1, k.cape, 14).drum(0, 0, 0, 0.16, 0.06, 0.12, k.cape, 14).pop());
    m.limb([0.2, 0, 0.36], [0.28, 0, 0.45], 0.085, 0.075, 'kCoat', 8);
    if (k.collar) { m.push().move(0.24, 0, 0.395).pitch(0.7); m.drum(0, 0, -0.02, 0.105, 0.1, 0.06, 'kInk', 10); if (k.spikes) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.limb([Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.02], 0.035, 0.004, 'kGilt', 5); } m.pop(); }
    if (k.lamp) { m.piece(() => m.box(0.34, 0, 0.2, 0.1, 0.1, 0.13, 'kGilt')); m.drum(0.34, 0, 0.33, 0.085, 0.02, 0.05, 'kInk', 6); }
    const jaw = f === 8 ? 0.05 : 0;
    m.ball(0.31, 0, 0.5, 0.105, 0.1, 0.095, 'kCoat', 10); m.limb([0.35, 0, 0.485], [0.48, 0, 0.465 + jaw * 0.4], 0.062, 0.042, 'kCoat', 8); m.ball(0.49, 0, 0.47 + jaw * 0.4, 0.03, 0.032, 0.026, 'kInk', 6);
    if (jaw) m.limb([0.36, 0, 0.45], [0.46, 0, 0.4], 0.04, 0.02, 'kInk', 6);
    m.ball(0.35, 0, 0.535, 0.06, 0.03, 0.04, 'kGilt', 7);
    for (const q of [-1, 1]) {
      m.ball(0.385, q * 0.055, 0.525, 0.024, 0.024, 0.026, 'kInk', 6);
      const flap = run ? s * 0.03 : 0;
      m.limb([0.27, q * 0.075, 0.57], [0.23, q * (0.15 + flap), 0.5], 0.045, 0.03, 'kPatch', 6); m.limb([0.23, q * (0.15 + flap), 0.5], [0.24, q * 0.15, 0.4 + flap], 0.034, 0.014, 'kPatch', 6);
    }
    const wag = run ? s * 0.06 : 0.05;
    m.limb([-0.28, 0, 0.31], [-0.37, wag, 0.4], 0.035, 0.03, 'kCoat', 6); m.limb([-0.37, wag, 0.4], [-0.4, wag * 1.6, 0.51], 0.03, 0.01, 'kGilt', 6);
    m.pop();
  }
  for (const k in COATS) U[k] = { build: dog };
})(globalThis.UK = globalThis.UK || {});
