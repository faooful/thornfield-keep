// Surfaces the art kit can paint. A material is { ramp, base, tex, spec, glow }: tex(u, v, x, y, z, out) returns a change in
// brightness (about -0.3 to 0.3) and may set out.ramp to paint that spot from another ramp (moss on stone, say).
// u runs along a face and v up it, in tiles; x, y, z is the spot in the model.
(function (UK) {
  'use strict';

  const R = UK.RAMPS, { noise, hash2 } = UK;
  const floor = Math.floor;

  // Courses of stone. Returns [brightness change, 0 at a joint].
  function courses(u, v, bw, bh, seed) {
    const row = floor(v / bh), shift = (row & 1) * 0.5 + hash2(row, 3, seed) * 0.25;
    const col = floor(u / bw + shift);
    const fu = u / bw + shift - col, fv = v / bh - row;
    const edge = Math.min(fu * bw, (1 - fu) * bw, fv * bh, (1 - fv) * bh);
    const tone = (hash2(col, row, seed) - 0.5) * 0.2;
    if (edge < 0.016) return -0.26;
    return tone + (fv > 0.72 ? 0.07 : 0) + (noise(u * 22, v * 22) - 0.5) * 0.14;
  }

  const brick = (ramp, base, bw = 0.26, bh = 0.14, moss = 0) => ({
    ramp: R[ramp], base,
    tex: (u, v, x, y, z, out) => {
      const t = courses(u, v, bw, bh, 11);
      if (moss && noise(x * 5 + 3, y * 5 + z * 3) > 1 - moss - (z < 0.35 ? 0.2 : 0)) { out.ramp = R.moss; return t * 0.6; }
      return t - (noise(u * 3 + 9, v * 2) - 0.5) * 0.2;
    },
  });
  const planks = (ramp, base, w = 0.13, along = 'v') => ({
    ramp: R[ramp], base,
    tex: (u, v) => {
      const a = along === 'v' ? u : v, b = along === 'v' ? v : u, i = floor(a / w), f = a / w - i;
      return (hash2(i, 1, 5) - 0.5) * 0.22 + (f < 0.12 ? -0.22 : 0) + (noise(a * 40, b * 5 + i * 7) - 0.5) * 0.2;
    },
  });
  const shingles = (ramp, base, w = 0.12, h = 0.1) => ({
    ramp: R[ramp], base,
    tex: (u, v) => {
      const row = floor(v / h), c = u / w + (row & 1) * 0.5, col = floor(c), fv = v / h - row, fu = c - col;
      return (hash2(col, row, 9) - 0.5) * 0.24 + (fv < 0.22 ? -0.24 : fv > 0.8 ? 0.06 : 0) + (fu < 0.1 ? -0.1 : 0);
    },
  });
  const mottled = (ramp, base, scale = 8, amount = 0.3, spec = 0) => ({
    ramp: R[ramp], base, spec,
    tex: (u, v, x, y, z) => (noise(x * scale + z * 3, y * scale - z * scale) - 0.5) * amount + (noise(x * scale * 3.1, z * scale * 3 + y * 5) - 0.5) * amount * 0.5,
  });
  const plain = (ramp, base, spec = 0, glow = 0) => ({ ramp: R[ramp], base, spec, glow, tex: null });

  UK.MATERIALS = {
    stone: brick('slate', 0.6),
    stoneMoss: brick('slate', 0.52, 0.26, 0.14, 0.22),
    lime: brick('lime', 0.68),
    limeBig: brick('lime', 0.66, 0.4, 0.2),
    limeMoss: brick('lime', 0.6, 0.34, 0.18, 0.24),
    plaster: mottled('bone', 0.62, 5, 0.16),
    timber: planks('wood', 0.46, 0.5),
    planks: planks('wood', 0.64),
    planksAcross: planks('wood', 0.64, 0.11, 'u'),
    oldPlanks: planks('lime', 0.46, 0.12, 'u'),
    bark: { ramp: R.wood, base: 0.36, tex: (u, v) => (noise(u * 26, v * 6) - 0.5) * 0.5 },
    roofPurple: shingles('purple', 0.5),
    roofSlate: shingles('slate', 0.42),
    roofRed: shingles('oxblood', 0.52),
    thatch: { ramp: R.straw, base: 0.58, tex: (u, v) => (noise(u * 30, v * 4) - 0.5) * 0.5 + ((v * 5) % 1 < 0.15 ? -0.16 : 0) },
    cloth: { ramp: R.purple, base: 0.55, tex: (u, v) => Math.sin(u * 14 + v * 4) * 0.1 },
    clothDark: plain('purple', 0.36),
    clothRed: { ramp: R.oxblood, base: 0.52, tex: (u, v) => Math.sin(u * 12 + v * 5) * 0.1 },
    clothBone: { ramp: R.bone, base: 0.6, tex: (u, v) => Math.sin(u * 13 + v * 3) * 0.08 },
    white: plain('bone', 0.82), gold: plain('gold', 0.6, 0.5), goldDark: plain('gold', 0.42, 0.3),
    iron: mottled('iron', 0.46, 12, 0.2, 0.5), ironDark: plain('iron', 0.28, 0.35), rope: plain('straw', 0.55), leather: mottled('wood', 0.4, 10, 0.2),
    rock: mottled('slate', 0.54, 5, 0.4), rockWarm: mottled('lime', 0.52, 5, 0.4), bone: plain('bone', 0.66), dark: plain('dusk', 0.08), soot: plain('dusk', 0.22),
    leafOak: mottled('moss', 0.56, 9, 0.34), leafPine: mottled('pine', 0.56, 9, 0.3), leafAutumn: mottled('autumn', 0.52, 9, 0.3), hay: mottled('straw', 0.66, 14, 0.4), reed: plain('straw', 0.5),
    mossy: mottled('moss', 0.5, 12, 0.3), earth: mottled('ochre', 0.42, 7, 0.3),
    dogCoat: mottled('lime', 0.72, 9, 0.2), dogPatch: mottled('purple', 0.4, 9, 0.2), waterFoam: plain('water', 0.72, 0.4, 0.2), ember: { ramp: R.oxblood, base: 0.6, spec: 0.7, glow: 0.35, tex: (u, v) => (noise(u * 6, v * 6) - 0.5) * 0.3 }, sail: { ramp: R.bone, base: 0.74, tex: (u, v) => Math.sin(v * 60) * 0.04 }, clothGold: { ramp: R.gold, base: 0.56, tex: (u, v) => Math.sin(u * 14 + v * 4) * 0.08 },
    bronze: mottled('gold', 0.46, 8, 0.2, 0.7), bellGold: { ramp: R.gold, base: 0.62, spec: 0.8, glow: 0.2, tex: null },
    impSkin: mottled('oxblood', 0.68, 9, 0.22, 0.1), impDark: plain('oxblood', 0.3), skin: plain('skin', 0.6),
    ghost: mottled('ghost', 0.62, 6, 0.26), ghostDeep: plain('ghost', 0.36), ooze: mottled('slime', 0.5, 6, 0.26, 0.9), oozeDeep: plain('slime', 0.28, 0.4),
    golem: { ramp: R.slate, base: 0.64, tex: (u, v, x, y, z, out) => {
      if (noise(x * 7 + 7 + z * 2, y * 7 + z * 6) > 0.74 - (z > 1 ? 0.12 : 0)) { out.ramp = R.moss; return -0.02; }
      return (noise(u * 9, v * 9) - 0.5) * 0.3 + ((v * 6) % 1 < 0.1 ? -0.14 : 0);
    } },
    glowGold: plain('gold', 0.86, 0, 1), glowFire: plain('fire', 0.7, 0, 1), glowPurple: plain('purple', 0.92, 0, 1), glowGhost: plain('ghost', 0.95, 0, 1), glowRed: plain('fire', 0.5, 0, 1),
    crystal: { ramp: R.purple, base: 0.66, spec: 0.8, glow: 0.35, tex: (u, v) => (noise(u * 6, v * 6) - 0.5) * 0.3 },
    window: plain('gold', 0.72, 0, 0.8),
  };
})(globalThis.UK = globalThis.UK || {});

// How each material prints, by side. [class, ink]: `light` is paper shaded with ink from `ink` (a share, 0 to 1) round the
// form; `mid` starts from more ink and shades less; `dark` is ink lit with sparse paper dots (a third entry makes it
// lighter where the sun is full); `leaf` is three flat tones; `ink` is solid. What is ours is paper, what attacks is ink.
(function (UK) {
  'use strict';

  const OURS = {
    roofPurple: ['dark'], cloth: ['dark'], clothDark: ['dark'], crystal: ['mid', 0.4], glowPurple: ['light', 0], roofRed: ['mid', 0.46], roofSlate: ['mid', 0.5], clothRed: ['mid', 0.5], thatch: ['light', 0.12],
    timber: ['light', 0.16], planks: ['light', 0.04], planksAcross: ['light', 0.04], oldPlanks: ['light', 0.12], bark: ['mid', 0.6], leather: ['mid', 0.4], rope: ['light', 0.1],
    iron: ['mid', 0.5], ironDark: ['dark'], dark: ['ink'], soot: ['ink'], window: ['ink'], gold: ['light', 0], goldDark: ['light', 0.2], bronze: ['light', 0.12], glowGold: ['light', 0], glowFire: ['light', 0], glowRed: ['light', 0.1], ember: ['mid', 0.4],
    leafOak: ['leaf', 0.125], leafPine: ['leaf', 0.375], leafAutumn: ['leaf', 0], hay: ['light', 0.1], rock: ['light', 0.1], rockWarm: ['light', 0.1], mossy: ['mid', 0.4], earth: ['mid', 0.3], reed: ['mid', 0.6], dogPatch: ['dark'],
  };
  const FOE = { ooze: ['mid', 0.7], golem: ['dark', 0, 1], ghost: ['light', 0.04], ghostDeep: ['mid', 0.4], cloud: ['mid', 0.6], cloudDark: ['mid', 0.72], plate: ['mid', 0.46], shell: ['mid', 0.7], coffer: ['mid', 0.66], clay: ['mid', 0.7], shroud: ['mid', 0.6], squid: ['mid', 0.7], rot: ['mid', 0.7], grub: ['mid', 0.7], dust: ['mid', 0.5], smoke: ['mid', 0.5], brassDark: ['mid', 0.4], dark: ['ink'] };
  // an enemy is ink, but for these, which stay paper: eyes, teeth, bone, glows
  const LIGHT_FOE = new Set(['bone', 'white', 'glowGold', 'glowFire', 'glowRed', 'glowGhost', 'gold', 'clothBone', 'twinBone', 'page', 'screen', 'vein', 'brass', 'plaster', 'rain', 'skin', 'window', 'mist', 'glowPurple']);
  // enemies add their own materials, and say here how each prints: UK.inkFoe({ name: [class, ink] })
  UK.inkFoe = (more) => Object.assign(FOE, more);
  const names = new Map();
  UK.inkClass = (m, side) => {
    if (names.size < Object.keys(UK.MATERIALS).length) for (const k in UK.MATERIALS) names.set(UK.MATERIALS[k], k);
    if (m.ink) return m.ink;
    const n = names.get(m);
    if (side === 'foe') return FOE[n] || (LIGHT_FOE.has(n) ? ['light', 0] : ['dark']);
    return OURS[n] || ['light', 0.02];
  };
})(globalThis.UK = globalThis.UK || {});
