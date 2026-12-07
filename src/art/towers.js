// The surfaces of everything that is ours, drawn the way a pen would: bare paper where the sun is, dots where it is not, and
// a few marks set by hand (a joint here, a plank there) only where they show. A material carries its own print class
// (`ink`, see UK.inkClass) and may carry `mark(u, v, L, up)`: the tone to print at a spot, or undefined for the plain
// surface. A mark is about 0.027 thick, one dot. L is how lit the spot is: above 0.8 the sun is on it.
(function (UK) {
  'use strict';

  const { hash2 } = UK, floor = Math.floor, ramp = UK.RAMPS.bone, M = UK.MATERIALS;
  const pen = (ink, mark) => ({ ramp, base: 0.5, tex: null, ink, mark });
  const on = (a, w) => a - floor(a / w) * w;          // how far into its repeat

  // courses of stone: joints on the lit side only, and not all of them
  const courses = (bw, bh, seed) => (u, v, L, up) => {
    if (L < 0.8 || up > 0.7) return undefined;
    const row = floor(v / bh), half = floor(u / (bw * 0.5));
    if (on(v, bh) < 0.027) return hash2(half, row, seed) > 0.42 ? 1 : undefined;
    const shift = (row & 1) * bw * 0.5;
    if (on(u + shift, bw) < 0.032) return hash2(floor((u + shift) / bw), row, seed + 1) > 0.5 ? 1 : undefined;
    return undefined;
  };
  const boards = (w, across) => (u, v, L, up) => {
    const a = across ? v : u, b = across ? u : v;
    if (on(a, w) > 0.031 || (up > 0.7 && L < 1)) return undefined;
    return hash2(floor(a / w), floor(b * 4), 5) > (L < 0.8 ? 0.75 : 0.3) ? 1 : undefined;
  };
  // a roof: dots of paper where the sun is, solid ink where it is not. A long flat one (rows) has its courses ruled in paper
  const roof = (rows) => (u, v, L) => {
    if (rows && on(v, 0.13) < 0.028 && hash2(floor(u / 0.08), floor(v / 0.13), 9) > 0.3) return L > 0.72 ? 1 : 0;
    return L > 1.02 ? 0.625 : L > 0.72 ? 0.75 : 1;
  };

  Object.assign(M, {
    kPaper: pen(['light', 0]),
    kGilt: pen(['light', -0.26]),                                   // what was gold: stays bright in the shade
    kAshlar: pen(['light', 0], courses(0.26, 0.13, 11)),
    kBoards: pen(['light', 0], boards(0.13)),
    kDeck: pen(['light', 0.04], boards(0.11, true)),
    kRoof: pen(['dark', 0, 1], roof(false)), kTiles: pen(['dark', 0, 1], roof(true)),
    kThatch: pen(['light', 0.06], (u, v, L) => (on(v, 0.1) < 0.03 && hash2(floor(u * 12), floor(v / 0.1), 3) > 0.35 ? 1 : L < 0.7 ? 0.5 : undefined)),
    kInk: pen(['ink']), kIron: pen(['dark', 0, 1]), kGrey: pen(['flat', 0.5]), kPale: pen(['flat', 0.25]), kDim: pen(['flat', 0.75]),
    kFlag: pen(['ink']), kStroke: { ...pen(['ink']), nib: true },      // a stroke of the pen: no outline round it
    kStripe: pen(['flat', 0], (u) => (on(u + 0.01, 0.15) < 0.075 ? 1 : 0)),
    kCheck: pen(['flat', 0], (u, v) => ((floor(u / 0.09) + floor(v / 0.09)) & 1 ? 1 : 0)),
    kSail: pen(['light', -0.45], (u, v) => (on(v, 0.17) < 0.028 ? 1 : undefined)),
    kGold: pen(['flat', 0], (u, v) => (on(v, 0.34) < 0.1 ? 1 : undefined)),
    kGem: pen(['facet', 0.25]),
    kBell: pen(['light', -0.04]),
    kBlack: pen(['dark', 0, 1]),
    kCoat: pen(['light', -0.06]), kPatch: pen(['ink']),
  });
})(globalThis.UK = globalThis.UK || {});

// Tower models, drawn for two inks. build(m, tiers) raises the building for its upgrades; what is built inFront is drawn over
// the part. part(m, tiers, phase) is what moves on top, standing at height(tiers): it turns to face the target when `aims`,
// and phase runs 0 to 1 over a shot (aims) or forever (not aims). Every tier shows: look for the tier checks.
//
// Each tower has one shape nothing else has (a lookout on a shaft, a long arm, a crystal in claws, a battlement, a cross of
// sails, a bow, a dog house with a bone, a bell in a frame), big plain masses of paper, and ink where the eye should go. A
// path adds its marks in one place: the first to the body and the weapon, the second to cloth, the third to the top and the
// ground. The sun is at the left: what faces +y is lit, what faces +x is in the shade. m.piece() gives a part its own line.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2, { flag, paw } = UK;
  const A = {};
  UK.TOWER_ART = A;

  const ring = (m, n, r, off, z, fn) => { for (let i = 0; i < n; i++) { const k = i / n * TAU + off; m.push().move(Math.cos(k) * r, Math.sin(k) * r, z).turn(k); fn(i); m.pop(); } };
  // only those that can be seen: the ones at the back of a ring are left out
  const near = (m, n, r, off, z, fn) => { for (let i = 0; i < n; i++) { const k = i / n * TAU + off; if (Math.cos(k) + Math.sin(k) < -0.75) continue; m.push().move(Math.cos(k) * r, Math.sin(k) * r, z).turn(k); m.piece(() => fn(i)); m.pop(); } };
  const plinth = (m, r = 0.46, h = 0.08) => m.piece(() => m.drum(0, 0, 0, r, r * 0.97, h, 'kPaper', 24));
  // a flame: a paper drop with an ink heart
  const flame = (m, x, y, z, s) => m.piece(() => { m.ball(x, y, z, s, s, s, 'kGilt', 9); m.drum(x, y, z + s * 0.3, s * 0.93, 0, s * 2.1, 'kGilt', 9); m.ball(x + s * 0.5, y + s * 0.5, z, s * 0.4, s * 0.4, s * 0.55, 'kInk', 6); });
  const brazier = (m, x, y, h, s = 0.06) => { m.limb([x, y, 0], [x, y, h], 0.034, 0.034, 'kStroke', 5); m.drum(x, y, h, 0.03, s * 1.4, s, 'kInk', 8); flame(m, x, y, h + s * 1.5, s); };
  const lantern = (m, x, y, z, s = 0.055) => { m.piece(() => m.box(x, y, z, s * 1.7, s * 1.7, s * 2, 'kGilt')); m.drum(x, y, z + s * 2, s * 1.7, 0.01, s * 1.3, 'kInk', 4, 'kInk', true); };
  // a banner on a wall that faces +y (side false) or +x (side true)
  const hang = (m, x, y, z, w, h, mat, side) => m.piece(() => { m.push().move(x, y, z); if (side) m.turn(Math.PI / 2); m.cloth(w, h, mat, (u, v) => (side ? -1 : 1) * (0.03 + Math.sin(v * 5) * 0.01), h * 0.22); m.pop(); });
  const badge = (m, x, y, z, s) => m.piece(() => paw(m, x, y, z, s, 'kGilt'));
  const shield = (m, x, y, z, r, side) => m.piece(() => { m.ball(x, y, z, side ? 0.03 : r, side ? r : 0.03, r, 'kInk', 14); m.ball(x + (side ? 0.02 : 0), y + (side ? 0 : 0.02), z, side ? 0.03 : r * 0.68, side ? r * 0.68 : 0.03, r * 0.68, 'kGilt', 12); m.ball(x + (side ? 0.045 : 0), y + (side ? 0 : 0.045), z, r * 0.3, r * 0.3, r * 0.3, 'kInk', 7); });
  const pole = (m, x, y, z, h, r = 0.034) => m.limb([x, y, z], [x, y, z + h], r, r, 'kStroke', 5);
  const bunting = (m, x, y, z, h, w, d, mat, phase = 1) => { pole(m, x, y, z, h); m.piece(() => flag(m, x, y, z + h, w, d, mat, phase)); };
  const shard = (m, x, y, r, h, lean = 0.25) => { m.push().move(x, y, 0.02).turn(Math.atan2(y, x)).pitch(lean); m.piece(() => { m.drum(0, 0, 0, r * 0.7, r, h * 0.35, 'kGem', 5, 'kGem', true); m.drum(0, 0, h * 0.35, r, 0, h * 0.65, 'kGem', 5, 'kGem', true); }); m.pop(); };
  const obelisk = (m, x, y, r, h) => { m.piece(() => m.box(x, y, 0, r * 2, r * 2, h, 'kPaper', 0.62)); m.drum(x, y, h, r * 0.9, 0, r * 1.5, 'kInk', 4, 'kInk', true); };
  // battlements round a square top, half-width q, at z
  const merlons = (m, q, z, n, mat, s = 0.11, h = 0.12, sides = [0, 1, 2, 3]) => { for (const k of sides) for (let i = 0; i < n; i++) { const o = -q + i * 2 * q / (n - 1), [x, y] = [[o, q], [q, o], [o, -q], [-q, o]][k]; if (k % 2 && (i === 0 || i === n - 1) && sides.length > 2) continue; m.piece(() => m.box(x, y, z, s, s, h, mat)); } };
  const crown = (m, z, r, k = 1) => { m.piece(() => m.drum(0, 0, z, r, r * 1.12, 0.1 * k, 'kGilt', 18)); ring(m, 8, r * 1.02, 0.2, z + 0.1 * k, () => m.piece(() => m.drum(0, 0, 0, r * 0.3, 0.01, 0.17 * k, 'kGilt', 5))); };
  const eye = (m, x, y, z, r) => { m.piece(() => m.ball(x, y, z, r, r, r, 'kGilt', 16)); m.piece(() => m.ball(x + r * 0.5, y + r * 0.5, z + r * 0.14, r * 0.56, r * 0.56, r * 0.56, 'kInk', 12)); m.ball(x + r * 0.86, y + r * 0.82, z + r * 0.46, r * 0.17, r * 0.17, r * 0.17, 'kGilt', 6); };
  const chain = (m, a, b, n, r = 0.035) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); m.piece(() => m.ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r, r, r, 'kInk', 6)); } };
  // turned stone: a profile of [radius, height] from the ground up, like a chess piece
  const turned = (m, profile, mat = 'kPaper', n = 24) => { for (let i = 1; i < profile.length; i++) { const [r0, z0] = profile[i - 1], [r1, z1] = profile[i]; m.drum(0, 0, z0, r0, r1, Math.max(0.001, z1 - z0), mat, n); } };

  // ---- Watchtower: a lookout on a tall shaft ----
  const wtHeight = (t) => 0.96 + t[2] * 0.12 + t[0] * 0.02;
  A.watchtower = {
    aims: true, frames: 4, height: (t) => wtHeight(t) + 0.02, muzzle: 0.3,
    build(m, t) {
      const h = wtHeight(t), [a, b, c] = t, w = 0.46, q = 0.36, wall = a >= 4 ? 'kAshlar' : 'kBoards';
      m.piece(() => m.box(0, 0, 0, 0.74, 0.74, 0.09, 'kPaper'));
      m.piece(() => m.box(0, 0, 0.08, w, w, h - 0.18, wall, 0.94));
      if (a < 3) for (const z of a ? [h * 0.62] : [0.26, h * 0.62]) m.box(0, 0, z, w + 0.02, w + 0.02, 0.05, 'kInk', 0.99);
      if (a >= 1) m.piece(() => m.box(0, 0, 0.08, w + 0.14, w + 0.14, [0, 0.14, 0.34, 0.46, 0.5][a], 'kAshlar', 0.92));
      if (a >= 2) { shield(m, 0, w / 2 + 0.08, 0.28, 0.1, false); if (a < 4) shield(m, w / 2 + 0.08, 0, 0.28, 0.1, true); }
      if (a >= 4) for (const [x, y] of [[0.34, 0.34], [0.34, -0.34], [-0.34, 0.34]]) { m.piece(() => m.drum(x, y, 0, 0.14, 0.11, 0.48, 'kPaper', 12)); m.piece(() => m.drum(x, y, 0.48, 0.16, 0, 0.26, 'kRoof', 10)); }
      m.box(0.02, w / 2 - 0.02, h * 0.6, 0.07, 0.05, 0.16, 'kInk');
      // the platform: corbels, floor, parapet
      m.piece(() => m.box(0, 0, h - 0.2, w - 0.02, w - 0.02, 0.18, 'kPaper', 1.6)); m.piece(() => m.box(0, 0, h - 0.04, q * 2 + 0.06, q * 2 + 0.06, 0.05, 'kPaper'));
      const rail = (far) => { const k = far ? -q : q; m.piece(() => m.box(0, k, h, q * 2 + 0.05, 0.05, 0.14, 'kPaper')); m.piece(() => m.box(k, 0, h, 0.05, q * 2 + 0.05, 0.14, 'kPaper')); };
      rail(true);
      const roofAt = h + 0.8, rise = c >= 4 ? 0.2 : 0.44;
      pole(m, -q, -q, h, 0.8, 0.036);
      m.inFront(() => {
        rail(false);
        pole(m, q, -q, h, 0.8, 0.036); pole(m, -q, q, h, 0.8, 0.036);       // no post at the near corner: it would hide the archer
        m.push().turn(Math.PI / 4);
        if (b >= 4) { m.piece(() => m.drum(0, 0, roofAt - 0.02, q * 1.62, q * 0.9, 0.2, 'kRoof', 4, 'kRoof', true)); m.piece(() => m.drum(0, 0, roofAt + 0.16, q * 0.8, q * 0.8, 0.1, 'kPaper', 4, 'kPaper', true)); m.piece(() => m.drum(0, 0, roofAt + 0.24, q * 1.2, 0.02, 0.4, 'kRoof', 4, 'kRoof', true)); }
        else m.piece(() => m.drum(0, 0, roofAt, q * 1.56, c >= 4 ? 0.26 : 0.02, rise, 'kRoof', 4, 'kRoof', true));
        m.pop();
        const top = roofAt + (b >= 4 ? 0.62 : rise);
        if (c >= 4) { crown(m, top - 0.02, 0.2); eye(m, 0, 0, top + 0.28, 0.17); }
        else bunting(m, 0, 0, top - 0.05, 0.3 + c * 0.04, b >= 3 ? 0.42 : 0.27, b >= 3 ? 0.2 : 0.15, b >= 3 ? 'kStripe' : 'kFlag', b);
        if (c >= 2) for (const [x, y] of [[q + 0.12, -q - 0.1], [-q - 0.1, q + 0.12]]) { m.limb([x, y, roofAt + 0.02], [x, y, roofAt - 0.08], 0.016, 0.016, 'kInk', 4); lantern(m, x, y, roofAt - 0.22, 0.06); }
        if (b >= 1) { hang(m, 0, q + 0.03, h + 0.1, 0.28, 0.44 + b * 0.05, 'kFlag', false); badge(m, 0, q + 0.08, h - 0.1, 0.11); }
        if (b >= 2) hang(m, q + 0.03, 0, h + 0.1, 0.28, 0.5, 'kStripe', true);
        if (b >= 4) for (const [x, y] of [[q + 0.14, -q - 0.14], [-q - 0.14, q + 0.14]]) bunting(m, x, y, roofAt - 0.02, 0.3, 0.26, 0.15, 'kStripe', x * 3);
      });
      if (c >= 3) { const z = h * 0.66; for (const side of [false, true]) { const x = side ? w / 2 - 0.01 : 0, y = side ? 0 : w / 2 - 0.01; m.piece(() => m.ball(x, y, z, side ? 0.05 : 0.15, side ? 0.15 : 0.05, 0.13, 'kGilt', 14)); m.piece(() => m.ball(x + (side ? 0.04 : 0), y + (side ? 0 : 0.04), z, side ? 0.03 : 0.075, side ? 0.075 : 0.03, 0.085, 'kInk', 10)); } }
    },
    part(m, t, phase) {
      if (t[0] >= 3) for (const [x, y] of [[-0.1, -0.22], [0.1, 0], [-0.1, 0.22]]) { m.push().move(x, y, 0).size(1.05); archer(m, phase, t); m.pop(); }
      else { m.push().size(1.25); archer(m, phase, t); m.pop(); }
    },
  };
  // an archer: a paper coat, an ink hood, and a bow big enough to read
  function archer(m, phase, t) {
    const pull = phase <= 0 ? 0 : phase < 0.5 ? -0.02 : 0.1 * (phase - 0.5) * 2;
    m.piece(() => m.drum(0, 0, 0, 0.12, 0.09, 0.34, 'kGilt', 9)); m.drum(0, 0, 0.14, 0.115, 0.112, 0.035, 'kInk', 9);
    m.piece(() => m.ball(0.02, 0, 0.41, 0.075, 0.075, 0.08, 'kGilt', 9)); m.piece(() => m.drum(-0.02, 0, 0.41, 0.095, 0.01, 0.18, t[0] >= 4 ? 'kGilt' : 'kInk', 8));
    m.piece(() => { m.limb([0, 0.07, 0.3], [0.19, 0.05, 0.32], 0.034, 0.028, 'kPaper', 5); m.limb([0, -0.07, 0.3], [0.07 - pull, -0.09, 0.31], 0.034, 0.028, 'kPaper', 5); });
    let last = null;
    for (let i = 0; i <= 6; i++) { const k = -1 + i / 3, p = [0.23 - k * k * 0.12, 0.05, 0.32 + k * 0.27]; if (last) m.limb(last, p, 0.026, 0.026, 'kStroke', 4); last = p; }
    if (phase > 0.5 || phase <= 0) m.limb([0.02 - pull, -0.01, 0.32], [0.4 - pull, 0.05, 0.32], 0.018, 0.018, 'kStroke', 4);
  }

  // ---- Trebuchet: a long arm over an A-frame ----
  A.trebuchet = {
    aims: true, frames: 7, height: () => 0.2, muzzle: 0.9,
    build(m, t) {
      const [a, b, c] = t;
      plinth(m, 0.5, 0.06);
      m.piece(() => m.drum(0, 0, 0.05, 0.46, 0.44, 0.13, c >= 3 ? 'kAshlar' : 'kPaper', 24));
      m.piece(() => m.drum(0, 0, 0.18, 0.4, 0.4, 0.02, a >= 4 ? 'kInk' : 'kPale', 24));
      if (c >= 2) near(m, 12, 0.455, 0.1, 0.09, () => m.ball(0, 0, 0, 0.03, 0.03, 0.03, 'kInk', 6));
      if (b >= 1) for (const [x, y] of [[0.3, 0.42], [0.44, 0.28], [0.16, 0.5], [0.5, 0.12]].slice(0, b >= 2 ? 4 : 2)) m.piece(() => m.ball(x, y, 0.08, 0.1, 0.1, 0.095, 'kGilt', 12));
      if (b >= 3) for (const [x, y, z] of [[0.36, 0.36, 0.22], [0.48, 0.22, 0.2], [0.22, 0.48, 0.2]]) m.piece(() => m.ball(x, y, z, 0.09, 0.09, 0.085, 'kGilt', 12));
      if (b >= 4) for (const s of [0, 1]) for (const [i, j, z] of [[0, 0, 0.09], [0.17, -0.1, 0.09], [0.08, -0.04, 0.23]]) m.piece(() => m.ball((s ? 0.42 : -0.46) + i * (s ? 1 : 1), (s ? -0.3 : 0.36) + j, z, 0.1, 0.1, 0.095, 'kGilt', 12));
      if (a >= 1 && a < 4) for (const [x, y] of [[0.36, 0.38], [-0.12, 0.5], [0.5, -0.12]].slice(0, a)) brazier(m, x, y, 0.22, 0.065);
      if (a >= 4) near(m, 7, 0.47, 0.1, 0, (i) => { m.drum(0, 0, 0, 0.11, 0.12, 0.1, 'kInk', 8); flame(m, 0, 0, 0.2, 0.11 + (i % 2) * 0.015); });
      if (c >= 3 && c < 4) near(m, 5, 0.46, 0.15, 0, () => m.box(0, 0, 0, 0.14, 0.16, 0.26, 'kPaper', 0.85));
      if (c >= 4) for (const [x, y] of [[0.44, 0.44], [0.46, -0.42], [-0.42, 0.46], [-0.42, -0.42]]) obelisk(m, x * 0.94, y * 0.94, 0.09, 0.5);
      if (a + b + c >= 3) bunting(m, -0.34, -0.3, 0, 1.0 + (Math.max(a, b, c) >= 4 ? 0.2 : 0), 0.34, 0.19, a >= 3 ? 'kStripe' : b >= 3 ? 'kCheck' : 'kFlag');
    },
    part(m, t, phase) {
      const [a, b, c] = t, axle = 0.74;
      m.push().size(1.3);
      for (const s of [-1, 1]) {
        m.piece(() => m.box(0, s * 0.17, 0, 0.86, 0.1, 0.08, 'kGilt'));
        m.piece(() => { m.limb([0.32, s * 0.17, 0.03], [0.02, s * 0.14, axle + 0.04], 0.055, 0.046, 'kGilt', 7); m.limb([-0.32, s * 0.17, 0.03], [-0.02, s * 0.14, axle + 0.04], 0.055, 0.046, 'kGilt', 7); });
        if (c >= 1) { m.push().move(-0.16, s * 0.25, 0.17).roll(Math.PI / 2); m.piece(() => m.drum(0, 0, -0.02, 0.15, 0.15, 0.04, 'kGilt', 14)); for (let i = 0; i < 8; i++) { const k = i / 8 * TAU; m.limb([Math.cos(k) * 0.15, Math.sin(k) * 0.15, 0], [Math.cos(k) * 0.19, Math.sin(k) * 0.19, 0], 0.03, 0.03, 'kStroke', 4); } m.drum(0, 0, -0.03, 0.05, 0.05, 0.06, 'kInk', 8); m.pop(); }
      }
      m.limb([0, -0.23, axle], [0, 0.23, axle], 0.055, 0.055, 'kInk', 8);
      // the arm: cocked with its long end low behind, swings up and over as it lets go
      const swing = phase <= 0 ? 0 : phase < 0.35 ? Math.pow(phase / 0.35, 2) : 1 - Math.max(0, phase - 0.5) / 0.5, ang = -0.6 + swing * 2.0, back = 0.98, fore = 0.34;
      m.push().move(0, 0, axle).pitch(ang);
      m.piece(() => m.limb([fore, 0, 0], [-back, 0, 0], 0.06, 0.036, 'kGilt', 8));
      for (const x of c >= 2 ? [0.14, -0.16, -0.4, -0.64] : [-0.22, -0.56]) m.limb([x - 0.024, 0, 0], [x + 0.024, 0, 0], 0.064, 0.064, 'kInk', 8);
      m.pop();
      const cx = Math.cos(ang) * fore, cz = axle - Math.sin(ang) * fore, k = 0.24 + (c >= 4 ? 0.12 : b * 0.01 + c * 0.015);
      m.piece(() => m.box(cx, 0, cz - 0.05 - k, k, k, k, c >= 4 ? 'kGilt' : 'kInk', 1.1));
      m.piece(() => m.box(cx, 0, cz - 0.05 - k * 0.62, k + 0.05, k + 0.05, 0.06, c >= 4 ? 'kInk' : 'kGilt'));
      const ex = -Math.cos(ang) * back, ez = axle + Math.sin(ang) * back;
      if (phase <= 0 || phase > 0.62) {
        const n = b >= 4 ? 3 : 1;
        for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * 0.2; if (a >= 2) flame(m, ex - 0.02, y, ez + 0.0, 0.115); else m.piece(() => m.ball(ex - 0.02, y, ez - 0.02, 0.11, 0.11, 0.11, 'kGilt', 14)); }
      } else m.limb([ex, 0, ez], [ex - 0.12, 0, ez - 0.18], 0.024, 0.024, 'kStroke', 4);
      m.pop();
    },
  };

  // ---- Arcane Spire: a crystal in claws on a turned column ----
  const spireH = (t) => 1.22 + t[0] * 0.05 + t[1] * 0.05 + t[2] * 0.03;
  A.spire = {
    aims: false, frames: 12, height: (t) => spireH(t) + 0.02, muzzle: 0.34,
    build(m, t) {
      const [a, b, c] = t, h = spireH(t);
      m.piece(() => turned(m, [[0.47, 0], [0.47, 0.07], [0.42, 0.13]]));
      m.piece(() => turned(m, [[0.38, 0.11], [0.31, 0.22], [0.24, 0.36], [0.2, 0.5]]));
      m.piece(() => turned(m, [[0.19, 0.48], [0.15, h - 0.2]], c >= 3 ? 'kAshlar' : 'kPaper'));
      m.piece(() => turned(m, [[0.22, 0.5], [0.24, 0.54], [0.22, 0.58], [0.1, 0.58]]));
      m.piece(() => turned(m, [[0.16, h - 0.22], [0.3, h - 0.06], [0.3, h], [0, h]]));
      for (const [k, z] of [[0.95, 0.68], [0.62, 0.9]]) if (c < 4) m.box(Math.cos(k) * 0.16, Math.sin(k) * 0.16, z, 0.05, 0.05, 0.13, 'kInk');
      const claws = a >= 2 ? 6 : 4;
      for (let i = 0; i < claws; i++) { const k = i / claws * TAU + (claws === 4 ? 0 : 0.26), x = Math.cos(k), y = Math.sin(k), make = () => m.piece(() => { m.limb([x * 0.25, y * 0.25, h - 0.03], [x * 0.33, y * 0.33, h + 0.2], 0.052, 0.045, 'kInk', 6); m.limb([x * 0.33, y * 0.33, h + 0.19], [x * 0.2, y * 0.2, h + 0.44 + a * 0.02], 0.046, 0.008, 'kInk', 6); }); if (x + y > 0.3) m.inFront(make); else make(); }
      if (b >= 1 && b < 4) { hang(m, 0.1, 0.22, 0.52, 0.22, 0.36, 'kFlag', false); badge(m, 0.1, 0.27, 0.37, 0.09); }
      if (b >= 2 && b < 4) hang(m, 0.22, 0.06, 0.52, 0.2, 0.36, 'kStripe', true);
      if (b === 3) for (const [x, y] of [[0.42, 0.16], [0.16, 0.42], [-0.4, 0.2], [0.2, -0.4]]) obelisk(m, x, y, 0.065, 0.34);
      if (b >= 4) { for (const [x, y] of [[0.46, 0], [0, 0.46], [-0.46, 0.02], [0.02, -0.46]]) obelisk(m, x, y, 0.1, 0.64); m.piece(() => turned(m, [[0.2, 0.86], [0.27, 0.94], [0.27, 1.0], [0.1, 1.0]])); near(m, 8, 0.25, 0.2, 1.0, () => m.box(0, 0, 0, 0.07, 0.09, 0.1, 'kPaper')); }
      if (a >= 3) for (const [x, y, s] of a >= 4 ? [[0.44, 0.06, 1.7], [0.06, 0.44, 1.5], [-0.38, 0.28, 1.6], [0.3, -0.38, 1.5]] : [[0.42, 0.04, 1.3], [0.02, 0.43, 1.2], [-0.38, 0.24, 1]]) shard(m, x, y, 0.075 * s, 0.3 * s);
      if (a >= 4) m.inFront(() => m.piece(() => turned(m, [[0.31, h - 0.07], [0.35, h - 0.03], [0.31, h + 0.02]], 'kGilt')));
      if (c >= 1) near(m, 11, 0.27, 0, 0.34, () => m.ball(0, 0, 0, 0.045, 0.045, 0.04, 'kInk', 7));
      if (c >= 2 && c < 4) { m.piece(() => m.box(0.2, 0.2, 0.4, 0.16, 0.16, 0.15, 'kGilt')); m.box(0.285, 0.285, 0.43, 0.03, 0.03, 0.07, 'kInk'); m.limb([0.14, 0.26, 0.54], [0.2, 0.2, 0.64], 0.025, 0.025, 'kInk', 5); m.limb([0.26, 0.14, 0.54], [0.2, 0.2, 0.64], 0.025, 0.025, 'kInk', 5); }
      if (c >= 3) for (const [x, y] of [[0.46, 0.06], [0.02, 0.46], [-0.36, 0.3], [0.3, -0.36]]) { m.piece(() => m.box(x, y, 0, 0.15, 0.15, 0.13, 'kInk')); chain(m, [x, y, 0.16], [x * 0.55, y * 0.55, h - 0.24], 9, 0.03); }
      if (c >= 4) {
        m.piece(() => m.box(0.17, 0.17, 0.64, 0.25, 0.25, 0.24, 'kGilt')); m.box(0.3, 0.22, 0.7, 0.02, 0.06, 0.1, 'kInk'); m.box(0.22, 0.3, 0.7, 0.06, 0.02, 0.1, 'kInk');
        for (const [x, y] of [[0.08, 0.26], [0.26, 0.08]]) m.limb([x, y, 0.88], [0.17, 0.17, 1.02], 0.035, 0.035, 'kInk', 5);
        m.inFront(() => { for (const k of [-0.5, 0.15, 0.78, 1.42, 2.1]) m.limb([Math.cos(k) * 0.3, Math.sin(k) * 0.3, h - 0.02], [Math.cos(k) * 0.28, Math.sin(k) * 0.28, h + 0.5], 0.022, 0.022, 'kInk', 4); m.piece(() => turned(m, [[0.31, h + 0.5], [0.31, h + 0.56], [0.1, h + 0.66], [0.02, h + 0.76]], 'kRoof', 16)); });
      }
    },
    part(m, t, phase) {
      const [a, b] = t, k = phase * TAU / 3, r = 0.17 + a * 0.015;
      m.push().move(0, 0, 0.27).turn(k);
      m.piece(() => { m.drum(0, 0, -r * 1.2, 0, r, r * 1.2, 'kGem', 6, 'kGem', true); m.drum(0, 0, 0, r, 0, r * 1.9, 'kGem', 6, 'kGem', true); });
      const n = a >= 4 ? 3 : 0;
      for (let i = 0; i < n; i++) { const q = (i / n) * TAU; m.push().turn(q).move(r + 0.24, 0, 0.04); m.piece(() => { m.drum(0, 0, -0.1, 0, 0.065, 0.1, 'kGem', 5, 'kGem', true); m.drum(0, 0, 0, 0.065, 0, 0.16, 'kGem', 5, 'kGem', true); }); m.pop(); }
      m.pop();
    },
  };

  // ---- Barracks: a battlemented block with a turret ----
  const waving = (m, phase, w, h, mat, up = 0.5) => { m.limb([0, 0, -0.1], [0, 0, up], 0.034, 0.034, 'kStroke', 5); m.piece(() => m.push().move(0, 0, up - 0.01).turn(-Math.PI / 4).move(w / 2, 0, 0).cloth(w, h, mat, (u) => Math.sin(u * 5 - phase * TAU) * 0.06 * u).pop()); };
  const turretTop = (t) => 0.86 + (t[0] >= 2 ? 0.2 : 0) + (t[0] >= 3 ? 0.22 : 0);
  A.barracks = {
    frames: 8, height: (t) => turretTop(t) + (t[2] >= 4 ? 0.5 : t[1] >= 4 ? 0.42 : 0.34), muzzle: 0.3,
    build(m, t) {
      const [a, b, c] = t, top = 0.5 + (a >= 2 ? 0.2 : 0), wall = b >= 2 ? 'kAshlar' : 'kPaper', tt = turretTop(t), q = 0.37;
      m.piece(() => m.box(0, 0, 0, 0.98, 0.98, 0.07, 'kPaper'));
      m.piece(() => m.box(0, 0, 0.06, q * 2 + 0.08, q * 2 + 0.08, 0.1, 'kPaper', 0.97));
      m.piece(() => m.box(0, 0, 0.14, q * 2, q * 2, top - 0.14, wall));
      m.piece(() => m.box(0, 0, top, q * 2 + 0.1, q * 2 + 0.1, 0.06, 'kPaper')); m.box(0, 0, top + 0.061, q * 2 - 0.1, q * 2 - 0.1, 0.004, 'kGrey');
      // the turret at the back, with its roof; the part flies from its top
      const r = a >= 3 ? 0.23 : 0.19;
      m.piece(() => m.drum(-0.2, -0.2, top, r, r, tt - top, wall, 18)); m.piece(() => m.drum(-0.2, -0.2, tt - 0.08, r, r + 0.06, 0.08, 'kPaper', 18)); if (b < 4 && c < 4) m.piece(() => m.drum(-0.2, -0.2, tt, r + 0.08, 0.02, 0.38, 'kRoof', 18));
      m.box(-0.2 + r * 0.6, -0.2 + r * 0.72, tt - 0.3, 0.06, 0.06, 0.14, 'kInk');
      merlons(m, q, top + 0.05, 3, 'kPaper', 0.2, 0.15, [2, 3, 0, 1]);
      // the gate, on the lit side, and slits
      m.piece(() => { m.box(0, q, 0.06, 0.3, 0.04, 0.22, 'kPaper'); m.push().move(0, q + 0.02, 0.27).roll(Math.PI / 2); m.drum(0, 0, -0.02, 0.15, 0.15, 0.04, 'kPaper', 14); m.pop(); });
      m.box(0, q + 0.02, 0.06, 0.2, 0.04, 0.2, 'kInk'); m.push().move(0, q + 0.04, 0.26).roll(Math.PI / 2); m.drum(0, 0, -0.005, 0.1, 0.1, 0.03, 'kInk', 14); m.pop();
      if (b >= 4) for (let i = 0; i < 3; i++) m.piece(() => m.box(-0.06 + i * 0.06, q + 0.06, 0.06, 0.022, 0.02, 0.24, 'kGilt'));
      for (const y of [-0.18, 0.14]) m.box(q, y, 0.24, 0.02, 0.06, 0.16, 'kInk');
      if (a >= 2) for (const x of [-0.24, 0.24]) m.box(x, q, top - 0.18, 0.06, 0.02, 0.13, 'kInk');
      // Daemonset: a tent for the second shift, another storey (above), a taller turret, two more turrets
      if (a >= 1 && a < 4) m.piece(() => { m.push().move(0.26, 0.45, 0.06); m.gable(0, 0, 0, 0.26, 0.22, 0.24, 'kStripe', false, 'kPaper'); m.pop(); });
      if (a >= 4) for (const [x, y] of [[0.38, 0.38], [0.38, -0.36], [-0.36, 0.38]]) { m.piece(() => m.drum(x, y, 0, 0.16, 0.14, top + 0.1, wall, 14)); m.piece(() => m.drum(x, y, top + 0.08, 0.14, 0.18, 0.06, 'kPaper', 14)); m.piece(() => m.drum(x, y, top + 0.14, 0.2, 0.01, 0.3, 'kRoof', 14)); m.box(x + 0.09, y + 0.1, top - 0.14, 0.05, 0.05, 0.12, 'kInk'); }
      // Integrations: spears by the wall, a great shield over ashlar, the forge, and the vanguard's helm for a roof
      if (b >= 1 && a < 4) for (const y of [-0.3, 0.3]) { m.limb([0.47, y, 0.05], [0.42, y, top + 0.26], 0.034, 0.034, 'kStroke', 4); m.piece(() => m.drum(0.42, y, top + 0.24, 0.055, 0, 0.2, 'kGilt', 5)); }
      if (b >= 2) shield(m, q + 0.02, 0, 0.36, 0.15, true);
      if (b >= 3) { m.piece(() => m.box(-0.4, 0.46, 0.06, 0.15, 0.13, 0.13, 'kInk')); flame(m, -0.4, 0.46, 0.27, 0.095); }
      if (b >= 4) { m.piece(() => m.drum(-0.2, -0.2, tt, r + 0.06, r + 0.04, 0.16, 'kGilt', 18)); m.piece(() => m.ball(-0.2, -0.2, tt + 0.16, r + 0.04, r + 0.04, 0.24, 'kGilt', 18)); m.piece(() => { for (let i = 0; i < 7; i++) { const k = -0.35 + i * 0.4; m.drum(-0.2 + Math.cos(k) * (r + 0.02), -0.2 + Math.sin(k) * (r + 0.02), tt + 0.1, 0.06, 0.06, 0.06, 'kInk', 6); } }); }
      // Fleet Automation: a drum, a signal mast, the scouts' lanterns, the beacon and the standards
      if (c >= 1) { m.piece(() => m.drum(0.42, 0.42, 0.05, 0.11, 0.11, 0.17, 'kStripe', 14, 'kGilt')); }
      if (c >= 2 && c < 4) { const x = -0.5, y = 0.12; pole(m, x, y, 0, 1.16, 0.036); m.limb([x + 0.2, y - 0.2, 1.06], [x - 0.2, y + 0.2, 1.06], 0.026, 0.026, 'kStroke', 4); for (const s of [-1, 1]) m.at(x + s * 0.13, y - s * 0.13, 1.06, () => m.piece(() => m.turn(-Math.PI / 4).cloth(0.2, 0.27, s > 0 ? 'kFlag' : 'kCheck', (u, v) => Math.sin(v * 4) * 0.02))); }
      if (c >= 3) for (const [x, y] of [[0.48, -0.36], [-0.3, 0.5]]) { pole(m, x, y, 0.04, 0.42); lantern(m, x, y, 0.44, 0.07); }
      if (c >= 4) { for (const [x, y] of [[q, -q], [-q, q]]) bunting(m, x, y, top + 0.1, 0.56, 0.3, 0.22, 'kCheck', x * 4 + y); m.piece(() => m.ball(-0.2, -0.2, tt + 0.22, 0.26, 0.26, 0.26, 'kGilt', 20)); m.piece(() => m.drum(-0.2, -0.2, tt + 0.2, 0.32, 0.32, 0.04, 'kInk', 24)); }
    },
    part(m, t, phase) { const n = t[0] + t[1] + t[2]; m.push().move(-0.2, -0.2, 0); waving(m, phase, 0.3 + n * 0.02, 0.19 + n * 0.008, t[1] >= 3 ? 'kStripe' : t[2] >= 3 ? 'kCheck' : 'kFlag', 0.36 + n * 0.02); m.pop(); },
  };

  // ---- Log Mill: a cross of sails ----
  const millH = (t) => 1.0 + (t[1] >= 2 ? 0.08 : 0);
  A.mill = {
    frames: 12, loop: 12, height: (t) => millH(t), muzzle: 0.3,
    build(m, t) {
      const [a, b, c] = t, h = millH(t);
      plinth(m, 0.48, 0.07);
      m.piece(() => m.drum(0, 0, 0.06, 0.42, 0.4, 0.26, 'kAshlar', 24)); m.piece(() => m.drum(0, 0, 0.31, 0.43, 0.43, 0.05, 'kPaper', 24));
      m.piece(() => m.drum(0, 0, 0.36, 0.37, 0.27, h - 0.4, c >= 3 ? 'kAshlar' : 'kPaper', 24));
      m.piece(() => m.drum(0, 0, h - 0.06, 0.31, 0.33, 0.06, 'kPaper', 20));
      if (c >= 4) { m.piece(() => m.drum(0, 0, h, 0.33, 0.33, 0.08, 'kPaper', 20)); m.piece(() => m.ball(0, 0, h + 0.08, 0.34, 0.34, 0.36, 'kBell', 20)); ring(m, 6, 0.3, 0.1, h + 0.1, () => m.ball(0, 0, 0.06, 0.03, 0.05, 0.05, 'kInk', 6)); m.piece(() => m.ball(0, 0, h + 0.48, 0.075, 0.075, 0.085, 'kGilt', 10)); pole(m, 0, 0, h + 0.5, 0.18, 0.03); }
      else { m.piece(() => m.drum(0, 0, h, 0.4, 0.02, 0.48, 'kRoof', 20)); m.piece(() => m.ball(0, 0, h + 0.48, 0.05, 0.05, 0.06, 'kGilt', 8)); }
      m.piece(() => m.box(0.385, 0.06, 0.06, 0.08, 0.22, 0.32, 'kPaper')); m.box(0.4, 0.06, 0.06, 0.07, 0.14, 0.26, 'kInk');
      m.box(0.29, 0.08, 0.62, 0.06, 0.08, 0.13, 'kInk');
      // Pipelines: sacks of gold, a grindstone, the scanner's eye, a hoard
      const sack = (x, y, s = 1) => { m.piece(() => m.ball(x, y, 0.11 * s, 0.11 * s, 0.11 * s, 0.12 * s, 'kGilt', 12)); m.piece(() => m.drum(x, y, 0.2 * s, 0.04 * s, 0.08 * s, 0.07 * s, 'kGilt', 8)); m.limb([x, y, 0.2 * s], [x, y, 0.22 * s], 0.055 * s, 0.055 * s, 'kInk', 7); };
      if (a >= 1) { sack(0.42, 0.3); if (a >= 2) sack(0.5, 0.12, 0.85); }
      if (a >= 2) { m.push().move(0.34, 0.5, 0.16).turn(0.5).roll(Math.PI / 2); m.piece(() => m.drum(0, 0, -0.04, 0.17, 0.17, 0.09, 'kGilt', 18)); m.drum(0, 0, -0.06, 0.045, 0.045, 0.12, 'kInk', 8); m.pop(); }
      if (a >= 3) { m.piece(() => m.drum(0, 0, 0.5, 0.36, 0.35, 0.05, 'kInk', 20)); m.limb([0.24, -0.1, 0.8], [0.44, -0.12, 0.84], 0.05, 0.05, 'kInk', 6); eye(m, 0.5, -0.1, 0.86, 0.12); }
      if (a >= 4) { for (let i = 0; i < 15; i++) { const k = -0.5 + i * 0.16, r = 0.44 + (i % 3) * 0.05; m.piece(() => m.drum(Math.cos(k) * r, Math.sin(k) * r, (i % 2) * 0.05, 0.075, 0.075, 0.045, 'kGilt', 10)); } m.piece(() => m.box(0.36, -0.34, 0.02, 0.26, 0.2, 0.15, 'kBoards')); m.piece(() => m.ball(0.36, -0.34, 0.17, 0.12, 0.09, 0.08, 'kGilt', 10)); }
      // Millpond: stacked logs, rune boards, the race
      const logs = (x, y, rows) => { for (let j = 0; j < rows; j++) for (let i = 0; i < rows - j; i++) { const yy = y + (i + j * 0.5) * 0.13, z = 0.07 + j * 0.115; m.piece(() => m.limb([x - 0.14, yy, z], [x + 0.14, yy, z], 0.062, 0.062, 'kInk', 8)); m.piece(() => m.ball(x + 0.14, yy, z, 0.02, 0.05, 0.05, 'kGilt', 8)); } };
      if (b >= 1) logs(0.38, -0.42, b >= 2 ? 3 : 2);
      if (b >= 3) { m.piece(() => m.box(0.335, -0.14, 0.5, 0.04, 0.22, 0.26, 'kInk')); for (let i = 0; i < 3; i++) m.box(0.36, -0.2 + i * 0.06, 0.55 + (i % 2) * 0.05, 0.02, 0.03, 0.11, 'kGilt'); }
      if (b >= 4) { m.piece(() => m.box(0.46, 0.26, 0.0, 0.2, 0.5, 0.18, 'kAshlar')); m.box(0.46, 0.26, 0.18, 0.12, 0.48, 0.004, 'kDim'); m.piece(() => { m.push().move(0.46, 0.54, 0.16).roll(-0.9); m.box(0, 0, 0, 0.13, 0.16, 0.03, 'kGilt'); m.pop(); }); }
      // Archives: crates, a vault door, a strongroom, the treasury's dome (above)
      const crate = (x, y, z, s) => { m.piece(() => m.box(x, y, z, s, s, s, 'kPaper')); m.piece(() => m.box(x, y, z + s * 0.4, s + 0.02, s + 0.02, s * 0.2, 'kInk')); };
      if (c >= 1) { crate(0.5, -0.1, 0.02, 0.17); if (c >= 2) { crate(0.44, -0.28, 0.02, 0.19); crate(0.48, -0.17, 0.19, 0.14); } }
      if (c >= 3) { m.piece(() => m.box(0.38, 0.3, 0.02, 0.34, 0.34, 0.3, 'kPaper')); m.piece(() => m.box(0.38, 0.3, 0.32, 0.4, 0.4, 0.06, 'kPaper')); m.push().move(0.38, 0.475, 0.17).roll(-Math.PI / 2); m.piece(() => m.drum(0, 0, 0, 0.12, 0.12, 0.03, 'kInk', 16)); m.piece(() => m.drum(0, 0, 0.03, 0.06, 0.06, 0.02, 'kGilt', 10)); m.pop(); }
      if (c >= 4) for (const [x, y] of [[0.5, 0.02], [0.14, 0.54]]) { m.piece(() => m.drum(x, y, 0.02, 0.07, 0.06, 0.4, 'kPaper', 10)); m.piece(() => m.ball(x, y, 0.5, 0.085, 0.085, 0.085, 'kGilt', 12)); }
    },
    // the sails, on an axle that points to the viewer's left
    part(m, t, phase) {
      const [a, b] = t, r = 0.76 + (b >= 2 ? 0.08 : 0), sail = a >= 4 ? 'kGold' : b >= 4 ? 'kStripe' : 'kSail';
      m.push().move(0.2, 0.36, 0.0).turn(Math.PI / 4 + 0.22);
      m.limb([-0.2, 0, 0], [0.14, 0, 0], 0.05, 0.05, 'kInk', 7);
      m.move(0.12, 0, 0).roll(phase * TAU / 4 + 0.35);
      for (let i = 0; i < 4; i++) {
        m.push().roll(i * TAU / 4);
        m.piece(() => m.quad([0.0, 0.0, r * 0.24], [0.02, 0.25, r * 0.24], [0.02, 0.25, r], [0.0, 0.0, r], sail));
        m.limb([0.01, 0, 0], [0.01, 0, r], 0.03, 0.03, 'kInk', 5);
        if (b >= 3) m.piece(() => m.ball(0.01, 0.12, r + 0.02, 0.06, 0.06, 0.06, 'kGilt', 8));
        m.pop();
      }
      m.piece(() => m.ball(0.03, 0, 0, 0.08, 0.09, 0.09, 'kGilt', 10));
      m.pop();
    },
  };

  // ---- Ballista: a bow ----
  A.ballista = {
    aims: true, frames: 6, height: (t) => 0.32 + (t[2] >= 2 ? 0.2 : 0), muzzle: 0.34,
    build(m, t) {
      const [a, b, c] = t, h = this.height(t);
      plinth(m, 0.5, 0.07);
      m.piece(() => m.drum(0, 0, 0.06, 0.42, 0.36, h - 0.14, c >= 2 ? 'kAshlar' : 'kPaper', 24)); m.piece(() => m.drum(0, 0, h - 0.09, 0.42, 0.42, 0.09, 'kPaper', 24)); m.piece(() => m.drum(0, 0, h - 0.004, 0.36, 0.36, 0.006, 'kGrey', 24));
      if (a === 3) near(m, 9, 0.42, 0.1, h - 0.05, () => m.limb([0, 0, 0], [0.18, 0, 0.08], 0.05, 0.004, 'kInk', 6));
      // API tests: spare bolts, then shields, spikes (above), gilt pillars
      if (a >= 1 && a < 4) for (let i = 0; i < 2; i++) { const x = 0.24 + i * 0.16, y = 0.46 - i * 0.12; m.limb([x, y, 0.02], [x - 0.04, y - 0.06, 0.4], 0.034, 0.034, 'kStroke', 4); m.piece(() => m.drum(x - 0.04, y - 0.06, 0.38, 0.055, 0, 0.17, 'kGilt', 6)); }
      if (a >= 2 && a < 4) for (const k of [0.1, 1.9]) m.push().turn(k - 0.2).move(0.42, 0, 0.18).piece(() => { m.ball(0, 0, 0, 0.04, 0.12, 0.12, 'kInk', 12); m.ball(0.03, 0, 0, 0.03, 0.07, 0.07, 'kGilt', 10); }).pop();
      if (a >= 4) for (const [x, y] of [[0.44, 0.44], [0.46, -0.42], [-0.42, 0.46]]) { m.piece(() => m.drum(x, y, 0, 0.1, 0.075, 0.46, 'kGilt', 12)); m.piece(() => m.ball(x, y, 0.54, 0.105, 0.105, 0.105, 'kGilt', 14)); }
      // Browser tests: banners round the base, then the three-railed line that rings it
      if (b >= 1) for (const [k, mat] of [[1.35, 'kFlag'], [0.22, 'kStripe']].slice(0, b >= 2 ? 2 : 1)) m.push().turn(k).move(0.43, 0, h - 0.02).piece(() => { m.turn(Math.PI / 2).cloth(0.3, 0.27, mat, (u, v) => -0.03 - Math.sin(v * 5) * 0.01, 0.06); }).pop();
      if (b >= 3) for (const [x, y] of [[0.5, 0.02], [0.02, 0.5], [-0.36, 0.36]]) { pole(m, x, y, 0, 0.5, 0.03); m.piece(() => m.ball(x, y, 0.55, 0.075, 0.075, 0.075, 'kGilt', 10)); }
      if (b >= 4) { near(m, 14, 0.5, 0.1, 0.0, () => m.box(0, 0, 0, 0.14, 0.07, 0.07, 'kInk')); m.piece(() => m.drum(0, 0, 0.0, 0.46, 0.45, 0.1, 'kGilt', 28)); for (const [x, y] of [[0.5, -0.2], [-0.36, 0.36], [0.12, -0.44]]) shard(m, x, y, 0.09, 0.44, 0.2); }
      // Continuous testing: a cog, a taller base (above), hoppers, the gatehouse
      if (c >= 1) for (const [x, y] of c >= 3 ? [[0.36, 0.36], [0.46, 0.1]] : [[0.36, 0.36]]) { m.push().move(x, y, 0.2).turn(Math.PI / 4).pitch(Math.PI / 2); m.piece(() => { for (let i = 0; i < 8; i++) { const k = i / 8 * TAU; m.push().turn(k).move(0.15, 0, 0); m.box(0, 0, 0, 0.07, 0.06, 0.06, 'kGilt'); m.pop(); } m.drum(0, 0, 0, 0.14, 0.14, 0.06, 'kGilt', 16); }); m.drum(0, 0, 0.06, 0.06, 0.06, 0.02, 'kInk', 10); m.pop(); }
      if (c >= 4) { for (const [x, y] of [[0.4, 0.42], [0.42, -0.4], [-0.4, 0.42]]) { m.piece(() => m.box(x, y, 0, 0.22, 0.22, 0.52, 'kAshlar', 0.92)); m.piece(() => m.box(x, y, 0.5, 0.27, 0.27, 0.06, 'kPaper')); m.push().move(x, y, 0); merlons(m, 0.1, 0.56, 2, 'kPaper', 0.1, 0.1); m.pop(); m.box(x - 0.02, y + 0.1, 0.22, 0.05, 0.02, 0.14, 'kInk'); } }
      if (a + b + c >= 3) bunting(m, -0.4, -0.36, 0, 1.06, 0.32, 0.18, c >= 4 ? 'kStripe' : b >= 3 ? 'kCheck' : 'kFlag');
    },
    // the mount: the string is drawn and loaded at rest, let go, then winched back
    part(m, t, phase) {
      const [a, b, c] = t, draw = phase <= 0 ? 1 : phase < 0.2 ? 0 : phase < 0.4 ? 0.06 : UK.clamp((phase - 0.4) / 0.5, 0, 1);
      m.push().size(1.26);
      m.piece(() => m.drum(0, 0, 0, 0.15, 0.1, 0.26, 'kInk', 10));
      const bow = (z, k) => {
        m.push().move(0, 0, z).size(1, k, 1);
        const span = 0.5 + (b >= 2 ? 0.07 : 0), tip = 0.06 - draw * 0.2, rails = b >= 3 ? 3 : 1, w = rails > 1 ? 0.5 : 0.24;
        m.piece(() => m.box(-0.06, 0, -0.06, 0.86, w, 0.12, 'kGilt'));
        m.box(-0.45, 0, -0.06, 0.08, w + 0.03, 0.125, 'kInk');
        for (const s of [-1, 1]) m.piece(() => { m.limb([0.3, s * 0.04, 0.02], [0.27 + tip * 0.35, s * span * 0.62, 0.03], 0.07, 0.06, 'kGilt', 8); m.limb([0.27 + tip * 0.35, s * span * 0.62, 0.03], [0.22 + tip, s * (0.06 + span), 0.03], 0.06, 0.03, 'kGilt', 8); });
        for (const s of [-1, 1]) m.limb([0.22 + tip, s * (0.06 + span), 0.04], [0.2 - draw * 0.44, 0, 0.12], 0.016, 0.016, 'kStroke', 3);
        m.piece(() => m.box(0.3, 0, -0.06, 0.15, w + 0.05, 0.15, 'kInk'));
        if (phase <= 0 || phase > 0.7) for (let i = 0; i < rails; i++) {
          const y = (i - (rails - 1) / 2) * 0.16, x0 = 0.2 - draw * 0.44;
          m.limb([x0, y, 0.12], [x0 + 0.66, y, 0.12], 0.03, 0.03, 'kStroke', 6); m.piece(() => m.limb([x0 + 0.64, y, 0.14], [x0 + 0.92, y, 0.14], 0.085 + a * 0.01, 0.004, 'kGilt', 8));
        }
        m.pop();
      };
      bow(0.3, 1);
      if (c >= 3) { m.limb([-0.06, 0, 0.3], [-0.06, 0, 0.66], 0.05, 0.05, 'kInk', 6); bow(0.66, 0.84); }
      m.pop();
    },
  };

  // ---- Hound Kennel: a dog house with a bone ----
  const kennelTop = (t) => 0.5 + (t[1] >= 3 ? 0.24 : 0);
  // a dog's head, looking along +x
  function dogHead(m, paper = 'kCoat', ears = 'kPatch') {
    m.piece(() => m.ball(0, 0, 0, 0.13, 0.12, 0.12, paper, 14)); m.piece(() => m.limb([0.05, 0, -0.02], [0.19, 0, -0.04], 0.075, 0.06, paper, 9)); m.ball(0.22, 0, -0.02, 0.045, 0.05, 0.04, 'kInk', 7);
    for (const q of [-1, 1]) { m.piece(() => { m.ball(-0.02, q * 0.1, 0.06, 0.06, 0.04, 0.05, ears, 8); m.limb([-0.02, q * 0.1, 0.06], [-0.03, q * 0.15, -0.12], 0.055, 0.04, ears, 7); }); m.ball(0.1, q * 0.06, 0.05, 0.026, 0.026, 0.03, 'kInk', 6); }
  }
  A.kennel = {
    frames: 8, height: () => 0.14, muzzle: 0.3,
    build(m, t) {
      const [a, b, c] = t, top = kennelTop(t), wall = a >= 3 ? 'kAshlar' : 'kPaper', g = 0.37;
      plinth(m, 0.52, 0.05);
      m.piece(() => m.box(-0.06, -0.06, 0.04, 0.74, 0.74, 0.07, 'kPaper'));
      m.piece(() => m.box(-0.06, -0.06, 0.1, 0.66, 0.66, top - 0.1, wall));
      m.piece(() => m.gable(-0.06, -0.06, top - 0.04, 0.84, 0.76, 0.5, 'kRoof', false, 'kPaper'));
      // barge boards down the gable, and the door
      const gy = 0.33, ridge = top + 0.46;
      for (const s of [-1, 1]) m.piece(() => m.limb([-0.06 + s * 0.44, gy, top - 0.07], [-0.06, gy, ridge + 0.02], 0.045, 0.045, 'kGilt', 5));
      const arch = (x, z, r, h) => { m.piece(() => { m.box(x, 0.265, z, r * 2.5, 0.04, h, 'kPaper'); m.push().move(x, 0.285, z + h).roll(Math.PI / 2); m.drum(0, 0, -0.02, r * 1.25, r * 1.25, 0.04, 'kPaper', 16); m.pop(); }); m.box(x, 0.28, z, r * 1.9, 0.04, h, 'kInk'); m.push().move(x, 0.3, z + h).roll(Math.PI / 2); m.drum(0, 0, -0.005, r * 0.95, r * 0.95, 0.03, 'kInk', 16); m.pop(); };
      arch(-0.06, 0.1, 0.18, 0.2);
      if (b >= 3) for (const x of [-0.2, 0.08]) arch(x, 0.58, 0.075, 0.07);
      // the sign on the ridge: a bone, or what the path puts in its place
      const bone = (x, y, z, s) => m.piece(() => { m.push().move(x, y, z).turn(-Math.PI / 4).size(s); m.limb([-0.24, 0, 0], [0.24, 0, 0], 0.062, 0.062, 'kGilt', 8); for (const q of [-1, 1]) for (const w of [-1, 1]) m.ball(q * 0.26, 0, w * 0.075, 0.085, 0.085, 0.085, 'kGilt', 10); m.pop(); });
      if (a >= 4) { m.piece(() => m.drum(-0.06, 0.12, ridge - 0.14, 0.2, 0.16, 0.2, 'kPaper', 14)); m.piece(() => m.drum(-0.06, 0.12, ridge + 0.05, 0.18, 0.15, 0.07, 'kInk', 14)); m.push().move(-0.06, 0.14, ridge + 0.3).turn(Math.PI / 4 + 0.5).size(1.75); dogHead(m); m.pop(); }
      else if (c >= 3) { const w = 0.15; for (const s of [-1, 1]) m.limb([-0.06 + s * w, 0.14 - s * w, ridge - 0.2], [-0.06 + s * w, 0.14 - s * w, ridge + 0.38], 0.04, 0.04, 'kInk', 5); m.limb([-0.06 - w, 0.14 + w, ridge + 0.36], [-0.06 + w, 0.14 - w, ridge + 0.36], 0.04, 0.04, 'kInk', 5); m.piece(() => { m.drum(-0.06, 0.14, ridge + 0.04, 0.15, 0.13, 0.05, 'kGilt', 14); m.drum(-0.06, 0.14, ridge + 0.09, 0.12, 0.06, 0.2, 'kGilt', 14); }); m.ball(-0.06, 0.14, ridge + 0.02, 0.05, 0.05, 0.05, 'kInk', 7); }
      else bone(-0.06, 0.3, ridge + 0.1, 0.92);
      // Root Cause: a bone to dig for, horns on the gable, spikes down the ridge, the great hound
      if (a >= 1) { m.push().move(0.38, 0.32, 0); bone(0, 0, 0.12, 0.6); m.pop(); }
      if (a >= 2) for (const s of [-1, 1]) m.piece(() => { const x = -0.06 + s * 0.46; m.limb([x, gy, top - 0.01], [x + s * 0.14, gy + 0.02, top + 0.1], 0.06, 0.05, 'kGilt', 7); m.limb([x + s * 0.14, gy + 0.02, top + 0.1], [x + s * 0.1, gy, top + 0.3], 0.05, 0.006, 'kGilt', 7); });
      if (a >= 3) { for (let i = 0; i < 5; i++) m.piece(() => m.drum(-0.06, 0.2 - i * 0.15, ridge - 0.04, 0.055, 0.004, 0.2, 'kInk', 6)); hang(m, 0.25, -0.06, top - 0.0, 0.3, 0.26, 'kStripe', true); }
      // Pack: another house, a gate, a loft (above), the whole litter
      const house = (x, y, s) => { m.push().move(x, y, 0.02).size(s); m.piece(() => m.box(0, 0, 0, 0.26, 0.26, 0.17, 'kPaper')); m.piece(() => m.gable(0, 0, 0.15, 0.38, 0.34, 0.22, 'kThatch', false, 'kPaper')); m.box(0, 0.13, 0.0, 0.13, 0.03, 0.15, 'kInk'); m.pop(); };
      if (b >= 1) house(0.42, 0.22, 0.95);
      if (b >= 2) for (const [x, y] of [[-0.46, 0.32], [0.14, 0.52]]) { m.piece(() => m.box(x, y, 0, 0.11, 0.11, 0.32, 'kPaper')); m.piece(() => m.ball(x, y, 0.38, 0.075, 0.075, 0.075, 'kGilt', 10)); }
      if (b >= 4) { house(0.46, -0.16, 0.95); house(0.36, 0.5, 0.8); for (const [x, y, k] of [[0.5, -0.44, 'kStripe'], [-0.5, 0.0, 'kFlag']]) bunting(m, x, y, 0, 0.86, 0.28, 0.17, k, y * 3); }
      // Insights: a bowl and a ball, a lantern, the alarm bell (above), the Prime's stone
      if (c >= 1) { m.piece(() => m.drum(0.46, 0.04, 0.03, 0.12, 0.1, 0.08, 'kInk', 12, 'kGilt')); m.piece(() => m.ball(-0.44, 0.34, 0.1, 0.085, 0.085, 0.085, 'kGilt', 12)); }
      if (c >= 2) { pole(m, 0.46, 0.22, 0, 0.5); lantern(m, 0.46, 0.22, 0.5, 0.075); }
      if (c >= 4) { m.piece(() => m.drum(0.46, -0.2, 0.02, 0.14, 0.13, 0.12, 'kPaper', 12)); m.piece(() => { m.drum(0.46, -0.2, 0.14, 0.11, 0.07, 0.5, 'kGem', 4, 'kGem', true); m.drum(0.46, -0.2, 0.64, 0.07, 0, 0.16, 'kGem', 4, 'kGem', true); }); eye(m, -0.06, 0.14, ridge + 0.56, 0.16); }
    },
    // somebody is home: a head in the doorway, which looks about
    part(m, t, phase) {
      const s = Math.sin(phase * TAU);
      m.push().move(-0.06, 0.36, 0.1 + s * 0.012).turn(Math.PI / 2 - 0.45 + s * 0.12);
      dogHead(m);
      m.pop();
    },
  };

  // ---- Bell Tower: a great bell in a frame ----
  const bellH = (t) => 1.14 + (t[0] >= 3 ? 0.06 : 0) + (t[1] >= 1 ? 0.04 : 0);
  A.bell = {
    acts: 2.4, frames: 13, height: (t) => bellH(t), muzzle: 0.2,
    build(m, t) {
      const [a, b, c] = t, h = bellH(t), px = a >= 4 ? 0.56 : 0.47, pier = c >= 3 ? 'kAshlar' : 'kPaper';
      m.piece(() => m.drum(0, 0, 0, 0.56, 0.55, 0.08, 'kPaper', 28)); m.piece(() => m.drum(0, 0, 0.08, 0.47, 0.46, 0.08, 'kPaper', 28));
      m.drum(0, 0, 0.16, 0.3, 0.3, 0.003, 'kGrey', 20);
      m.push().turn(-Math.PI / 4);            // the frame faces the viewer: x is to the right, y toward the viewer
      for (const s of [-1, 1]) {
        m.piece(() => m.box(s * px, 0, 0.06, 0.25, 0.25, 0.16, 'kPaper')); m.piece(() => m.drum(s * px, 0, 0.22, 0.1, 0.085, h - 0.3, pier, 16)); m.piece(() => m.drum(s * px, 0, h - 0.1, 0.1, 0.15, 0.1, 'kPaper', 16));
        if (c >= 2) for (const z of [0.36, 0.62, 0.88]) m.piece(() => m.drum(s * px, 0, z, 0.115, 0.115, 0.06, 'kInk', 14));
        if (c >= 3) for (const z of [0.5, 0.8]) m.limb([s * (px + 0.06), 0, z], [s * (px + 0.24), 0, z + 0.06], 0.045, 0.004, 'kInk', 6);
      }
      m.inFront(() => {
        m.piece(() => m.limb([-px - 0.16, 0, h + 0.03], [px + 0.16, 0, h + 0.03], 0.065, 0.065, 'kPaper', 10));
        const w = px * 2 + 0.36, top = h + 0.08 + (b >= 4 ? 0.2 : 0.3);
        if (b >= 4) { m.piece(() => m.box(0, 0, h + 0.08, w, 0.42, 0.2, 'kRoof', 0.6)); m.pop(); crown(m, top - 0.02, 0.19, 1); eye(m, 0, 0, top + 0.28, 0.17); m.push().turn(-Math.PI / 4); }
        else { m.piece(() => m.gable(0, 0, h + 0.07, w, 0.4, 0.3, 'kTiles', true, 'kPaper')); m.piece(() => m.limb([-w / 2, 0, top - 0.01], [w / 2, 0, top - 0.01], 0.035, 0.035, 'kPaper', 6)); }
        if (b >= 3 && b < 4) { m.push().move(0, 0.1, top + 0.0).roll(-Math.PI / 2); m.piece(() => m.drum(0, 0, 0, 0.21, 0.21, 0.05, 'kGilt', 24)); m.limb([0, -0.0, 0.07], [0, -0.14, 0.07], 0.026, 0.026, 'kInk', 4); m.limb([0, 0, 0.07], [0.1, 0, 0.07], 0.026, 0.026, 'kInk', 4); m.pop(); }
        if (a >= 4) { for (const s of [-1, 0, 1]) m.piece(() => { m.ball(s * 0.42, 0, top + 0.05, 0.1, 0.1, 0.1, 'kGilt', 12); m.drum(s * 0.42, 0, top + 0.1, 0.05, 0, 0.16, 'kGilt', 8); }); }
        else if (c >= 3) for (let i = -3; i <= 3; i++) { const x = i * 0.18; m.piece(() => m.drum(x, 0, top - 0.02, 0.05, 0.004, c >= 4 ? 0.28 : 0.2, 'kInk', 6)); }
        else if (b < 3) for (const s of [-1, 1]) m.piece(() => m.ball(s * (w / 2 - 0.02), 0, top + 0.02, 0.06, 0.06, 0.07, 'kGilt', 9));
        if (b >= 2) for (const s of [-1, 1]) { m.limb([s * (w / 2 - 0.03), 0.16, h + 0.1], [s * (w / 2 - 0.03), 0.16, h - 0.04], 0.018, 0.018, 'kInk', 4); lantern(m, s * (w / 2 - 0.03), 0.16, h - 0.2, 0.06); }
      });
      if (b >= 1) for (const s of [-1, 1]) { m.piece(() => m.push().move(s * px, 0.1, h - 0.12).cloth(0.22, 0.52, 'kFlag', (u, v) => 0.03 + Math.sin(v * 5) * 0.012, 0.1).pop()); badge(m, s * px, 0.16, h - 0.36, b >= 2 ? 0.1 : 0.08); }
      if (a >= 3) for (const s of [-1, 1]) m.piece(() => { m.limb([s * (px + 0.06), 0.02, h - 0.2], [s * (px + 0.16), 0.04, h - 0.14], 0.04, 0.05, 'kGilt', 10); m.limb([s * (px + 0.16), 0.04, h - 0.14], [s * (px + 0.32), 0.06, h - 0.04], 0.05, 0.14, 'kGilt', 12, ); });
      m.pop();
      if (a >= 1 && a < 4) for (const [x, y] of [[0.36, 0.36], [0.5, 0.18]].slice(0, a >= 2 ? 2 : 1)) { m.piece(() => { m.drum(x, y, 0.06, 0.13, 0.11, 0.05, 'kBell', 12); m.drum(x, y, 0.11, 0.1, 0.05, 0.14, 'kBell', 12); }); m.ball(x, y, 0.27, 0.035, 0.035, 0.035, 'kInk', 6); }
      if (c >= 1) for (const [x, y] of [[0.5, 0.06], [0.06, 0.5]]) brazier(m, x, y, 0.24, 0.06);
      if (c >= 4) for (const [x, y, s] of [[0.5, -0.2, 1], [-0.2, 0.5, 1], [0.36, 0.36, 0.8], [0.54, 0.22, 0.7], [0.22, 0.54, 0.7]]) { m.push().move(x, y, 0).turn(Math.atan2(y, x)).pitch(0.3); m.piece(() => m.drum(0, 0, 0, 0.09 * s, 0.004, 0.42 * s, 'kInk', 5)); m.pop(); }
    },
    part(m, t, phase) {
      const [a, , c] = t, swing = Math.sin(phase * TAU * 2) * 0.3 * Math.pow(1 - phase, 1.4), n = a >= 4 ? 2 : 1, k = n > 1 ? 0.92 : 1 + a * 0.05, mat = c >= 4 ? 'kInk' : 'kBell';
      m.push().turn(-Math.PI / 4);
      for (let i = 0; i < n; i++) {
        m.push().move(n > 1 ? (i - 0.5) * 0.54 : 0, 0, 0.02).pitch(swing * (i ? -1 : 1)).size(k);
        m.limb([0, 0, 0], [0, 0, -0.14], 0.045, 0.045, 'kInk', 6);
        m.piece(() => { m.ball(0, 0, -0.2, 0.12, 0.12, 0.09, mat, 18); m.drum(0, 0, -0.38, 0.17, 0.12, 0.18, mat, 24); m.drum(0, 0, -0.52, 0.245, 0.17, 0.14, mat, 24); });
        m.piece(() => m.drum(0, 0, -0.57, 0.27, 0.25, 0.06, mat, 24, mat));
        if (a >= 2) m.piece(() => m.drum(0, 0, -0.41, 0.19, 0.18, 0.04, c >= 4 ? 'kGilt' : 'kInk', 24));
        if (c >= 1) { const ink = c >= 4 ? 'kGilt' : 'kInk'; for (const [p, q] of [[[0.03, 0.2, -0.55], [0.08, 0.17, -0.45]], [[0.08, 0.17, -0.45], [0.0, 0.165, -0.38]], [[0.0, 0.165, -0.38], [0.05, 0.13, -0.28]]]) m.limb(p.map((v, j) => (j === 1 ? v + 0.02 : v)), q.map((v, j) => (j === 1 ? v + 0.02 : v)), 0.026, 0.026, ink, 4); }
        m.ball(swing * -0.12, 0, -0.6, 0.075, 0.075, 0.065, 'kInk', 8);
        m.pop();
      }
      m.pop();
    },
  };
})(globalThis.UK = globalThis.UK || {});
