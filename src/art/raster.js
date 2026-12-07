// A small software renderer. Models are built from simple solids, lit by one sun with real shadows, then printed: each
// spot is sorted into paper, mid or ink by its material (UK.inkClass), shaded in tones (src/art/palette.js), and drawn with
// ink lines at its silhouette, where one part stands before another and where two faces meet. It runs once per picture
// when the game starts; playing only copies the results.
(function (UK) {
  'use strict';

  const SUN = (() => { const v = [-0.5, 0.5, 0.78], l = Math.hypot(...v); return v.map((c) => c / l); })();
  UK.SUN = SUN;
  const DEPTH_XY = 0.612, DEPTH_Z = 0.5, INK = UK.INK;

  UK.Mesh = class {
    constructor() {
      this.pos = []; this.nrm = []; this.uv = []; this.mat = []; this.layer = []; this.tag = [];   // triangles
      this.splats = [];                                                              // leaves: small discs
      this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; this.stack = [];
      this.front = 0; this.tags = 0; this.now = 0;
    }
    push() { this.stack.push(this.m.slice()); return this; }
    pop() { this.m = this.stack.pop(); return this; }
    mul(b) {
      const a = this.m, o = new Array(12);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
      }
      this.m = o;
      return this;
    }
    move(x, y, z = 0) { return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); }
    turn(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }
    pitch(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }   // about y: positive tips +x down
    roll(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }
    size(x, y = x, z = x) { return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]); }
    at(x, y, z, fn) { this.push().move(x, y, z); fn(this); return this.pop(); }
    // everything built inside is also drawn in front of whatever stands in the model (a parapet before its archer)
    inFront(fn) { const was = this.front; this.front = 1; fn(this); this.front = was; return this; }

    // everything built inside is one piece of its own: towers and units are drawn with a line where pieces meet
    piece(fn) { const was = this.now; this.now = ++this.tags; fn(this); this.now = was; return this; }

    point(p) { const m = this.m; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]; }
    dir(n) { const m = this.m, v = [m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[4] * n[0] + m[5] * n[1] + m[6] * n[2], m[8] * n[0] + m[9] * n[1] + m[10] * n[2]], l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

    tri(a, b, c, mat, na, nb, nc, ua, ub, uc) {
      const A = this.point(a), B = this.point(b), C = this.point(c);
      let n = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
      const l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-9) return;
      n = [n[0] / l, n[1] / l, n[2] / l];
      this.pos.push(...A, ...B, ...C);
      for (const k of [na, nb, nc]) this.nrm.push(...(k ? this.dir(k) : n));
      this.uv.push(...(ua || [a[0] + a[1], a[2]]), ...(ub || [b[0] + b[1], b[2]]), ...(uc || [c[0] + c[1], c[2]]));
      this.mat.push(UK.MATERIALS[mat] || mat); this.layer.push(this.front); this.tag.push(this.now);
    }
    quad(a, b, c, d, mat, n, ua, ub, uc, ud) {
      this.tri(a, b, c, mat, n, n, n, ua, ub, uc); this.tri(a, c, d, mat, n, n, n, ua, uc, ud);
    }
    // A box standing on z, centred on x, y. top scales its upper face, so walls can batter inward.
    box(x, y, z, w, d, h, mat, top = 1, capMat = mat) {
      const a = w / 2, b = d / 2, s = top, z1 = z + h;
      const lo = [[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z]];
      const hi = [[x - a * s, y - b * s, z1], [x + a * s, y - b * s, z1], [x + a * s, y + b * s, z1], [x - a * s, y + b * s, z1]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) & 3, len = i & 1 ? d : w;
        this.quad(lo[i], lo[j], hi[j], hi[i], mat, null, [i * 7.1, z], [i * 7.1 + len, z], [i * 7.1 + len, z1], [i * 7.1, z1]);
      }
      this.quad(hi[0], hi[1], hi[2], hi[3], capMat, null, [0, 0], [w, 0], [w, d], [0, d]);
      return this;
    }
    // A round (or n-sided) drum or cone.
    drum(x, y, z, r0, r1, h, mat, n = 14, capMat = mat, flat = false) {
      const slope = (r0 - r1) / (h || 1);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const p0 = [x + c0 * r0, y + s0 * r0, z], p1 = [x + c1 * r0, y + s1 * r0, z], q0 = [x + c0 * r1, y + s0 * r1, z + h], q1 = [x + c1 * r1, y + s1 * r1, z + h];
        const n0 = flat ? null : [c0, s0, slope], n1 = flat ? null : [c1, s1, slope], u0 = a0 * Math.max(r0, r1), u1 = a1 * Math.max(r0, r1);
        this.tri(p0, p1, q1, mat, n0, n1, n1, [u0, z], [u1, z], [u1, z + h]);
        if (r1 > 1e-4) {
          this.tri(p0, q1, q0, mat, n0, n1, n0, [u0, z], [u1, z + h], [u0, z + h]);
          this.tri([x, y, z + h], q0, q1, capMat, null, null, null, [0, 0], [c0 * r1, s0 * r1], [c1 * r1, s1 * r1]);
        }
      }
      return this;
    }
    ball(x, y, z, rx, ry, rz, mat, n = 10) {
      const m = Math.max(4, n >> 1);
      const p = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / m - 0.5) * Math.PI, c = Math.cos(b); return [Math.cos(a) * c, Math.sin(a) * c, Math.sin(b)]; };
      const P = (v) => [x + v[0] * rx, y + v[1] * ry, z + v[2] * rz], N = (v) => [v[0] / rx, v[1] / ry, v[2] / rz];
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1);
        const ua = [(i / n) * rx * 6, (j / m) * rz * 3], ub = [((i + 1) / n) * rx * 6, ua[1]], uc = [ub[0], ((j + 1) / m) * rz * 3], ud = [ua[0], uc[1]];
        this.tri(P(a), P(b), P(c), mat, N(a), N(b), N(c), ua, ub, uc);
        this.tri(P(a), P(c), P(d), mat, N(a), N(c), N(d), ua, uc, ud);
      }
      return this;
    }
    // A rounded bar between two points: limbs, beams, ropes, horns.
    limb(a, b, r0, r1, mat, n = 7) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1e-6;
      const yaw = Math.atan2(d[1], d[0]), pit = Math.acos(UK.clamp(d[2] / len, -1, 1));
      this.push().move(a[0], a[1], a[2]).turn(yaw).pitch(pit);
      this.drum(0, 0, 0, r0, r1, len, mat, n);
      return this.pop();
    }
    // A gable roof: ridge along x when along is true.
    gable(x, y, z, w, d, h, mat, along = true, endMat = 'plaster') {
      const a = w / 2, b = d / 2, t = z + h, sl = along ? Math.hypot(b, h) : Math.hypot(a, h);
      if (along) {
        this.quad([x - a, y + b, z], [x + a, y + b, z], [x + a, y, t], [x - a, y, t], mat, null, [0, 0], [w, 0], [w, sl], [0, sl]);
        this.quad([x + a, y - b, z], [x - a, y - b, z], [x - a, y, t], [x + a, y, t], mat, null, [0, 0], [w, 0], [w, sl], [0, sl]);
        this.tri([x + a, y - b, z], [x + a, y, t], [x + a, y + b, z], endMat); this.tri([x - a, y + b, z], [x - a, y, t], [x - a, y - b, z], endMat);
      } else {
        this.quad([x + a, y - b, z], [x + a, y + b, z], [x, y + b, t], [x, y - b, t], mat, null, [0, 0], [d, 0], [d, sl], [0, sl]);
        this.quad([x - a, y + b, z], [x - a, y - b, z], [x, y - b, t], [x, y + b, t], mat, null, [0, 0], [d, 0], [d, sl], [0, sl]);
        this.tri([x - a, y + b, z], [x + a, y + b, z], [x, y + b, t], endMat); this.tri([x - a, y - b, z], [x, y - b, t], [x + a, y - b, z], endMat);
      }
      return this;
    }
    // A hanging or flying cloth in the plane of x and z, rippled in y by wave(u, v).
    cloth(w, h, mat, wave, tail = 0) {
      const nx = 6, ny = 5, p = (i, j) => {
        const u = i / nx, v = j / ny;
        const drop = tail ? (1 - Math.abs(u - 0.5) * 2) * tail * v : 0;
        return [(u - 0.5) * w, wave(u, v), -v * h + drop];
      };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const A = p(i, j), B = p(i + 1, j), C = p(i + 1, j + 1), D = p(i, j + 1);
        const U = (i2, j2) => [(i2 / nx) * w, (j2 / ny) * h];
        this.quad(A, B, C, D, mat, null, U(i, j), U(i + 1, j), U(i + 1, j + 1), U(i, j + 1));
      }
      return this;
    }
    leaf(x, y, z, r, n, mat) { const p = this.point([x, y, z]); this.splats.push({ p, r, n: this.dir(n), mat: UK.MATERIALS[mat], layer: this.front }); return this; }
    // A clump of leaves: discs scattered over a ball, lit as if the ball were solid.
    clump(x, y, z, rx, rz, mat, count, rng, r = 0.07) {
      for (let i = 0; i < count; i++) {
        const a = rng.next() * Math.PI * 2, c = rng.range(-0.75, 1), s = Math.sqrt(1 - c * c), k = rng.range(0.72, 1.06);
        const n = [Math.cos(a) * s, Math.sin(a) * s, c];
        this.leaf(x + n[0] * rx * k, y + n[1] * rx * k, z + c * rz * k, r * rng.range(0.7, 1.25), [n[0] + rng.range(-0.4, 0.4), n[1] + rng.range(-0.4, 0.4), n[2] + rng.range(-0.2, 0.4)], mat);
      }
      return this;
    }
  };

  // Fill one triangle of a depth buffer; hit(index, b1, b2) is called where it is nearest so far.
  function fill(ax, ay, az, bx, by, bz, cx, cy, cz, W, H, zb, hit) {
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) return;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    const inv = 1 / area;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5;
        const b0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * inv; if (b0 < 0) continue;
        const b1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * inv; if (b1 < 0) continue;
        const b2 = 1 - b0 - b1; if (b2 < 0) continue;
        const z = az * b0 + bz * b1 + cz * b2, i = y * W + x;
        if (z > zb[i]) { zb[i] = z; hit(i, b1, b2); }
      }
    }
  }
  function disc(cx, cy, z, r, W, H, zb, hit, squash = 1) {
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r * squash)), y1 = Math.min(H - 1, Math.ceil(cy + r * squash));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / squash;
      if (dx * dx + dy * dy > r * r) continue;
      const i = y * W + x;
      if (z > zb[i]) { zb[i] = z; hit(i, 0, 0); }
    }
  }
  const norm = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // Draw a mesh. Returns { w, h, ox, oy, data, inked } with (ox, oy) the pixel that stands on the model's origin; with
  // opts.split also { front } (only what was built inFront), and with opts.shadow { shadow } (its shadow on flat ground).
  // opts.side says whose it is, which decides how its materials print: 'foe', 'tower', 'unit' or 'scene' (the default).
  UK.renderMesh = (mesh, opts = {}) => {
    const { scale: K = 1, turn = 0, side = 'scene', ground = side !== 'tower' } = opts, ss = 3, pad = 5, pos = mesh.pos, T = mesh.mat.length, ct = Math.cos(turn), st = Math.sin(turn), foe = side === 'foe', tower = side === 'tower', ours = tower || side === 'unit';
    const N = T * 3, wx = new Float32Array(N), wy = new Float32Array(N), wz = new Float32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N);
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    const see = (x, y, z, e) => { const sx = (x - y) * 32 * K, sy = ((x + y) * 16 - z * 39) * K; l = Math.min(l, sx - e); r = Math.max(r, sx + e); t = Math.min(t, sy - e); b = Math.max(b, sy + e); };
    for (let i = 0; i < N; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], n0 = mesh.nrm[i * 3], n1 = mesh.nrm[i * 3 + 1];
      wx[i] = x * ct - y * st; wy[i] = x * st + y * ct; wz[i] = pos[i * 3 + 2]; nx[i] = n0 * ct - n1 * st; ny[i] = n0 * st + n1 * ct; nz[i] = mesh.nrm[i * 3 + 2];
      see(wx[i], wy[i], wz[i], 0);
    }
    const splats = mesh.splats.map((s) => ({ ...s, x: s.p[0] * ct - s.p[1] * st, y: s.p[0] * st + s.p[1] * ct, z: s.p[2], nx: s.n[0] * ct - s.n[1] * st, ny: s.n[0] * st + s.n[1] * ct, nz: s.n[2] }));
    for (const s of splats) see(s.x, s.y, s.z, s.r * 45 * K);
    const ox = Math.ceil(-l) + pad, oy = Math.ceil(-t) + pad, w = Math.ceil(r) + ox + pad, h = Math.ceil(b) + oy + pad, W = w * ss, H = h * ss, size = W * H, k = K * ss, small = h < 64;
    const classes = new Map(), cls = (m) => { let c = classes.get(m); if (!c) classes.set(m, c = UK.inkClass(m, side)); return c; };

    // the sun's view, for shadows
    const right = norm([SUN[1], -SUN[0], 0]), up = cross(right, SUN), LS = 34 * K * 2;
    const lx = (x, y, z) => (x * right[0] + y * right[1] + z * right[2]) * LS, ly = (x, y, z) => (x * up[0] + y * up[1] + z * up[2]) * LS, lz = (x, y, z) => x * SUN[0] + y * SUN[1] + z * SUN[2];
    let a0 = Infinity, a1 = -Infinity, c0 = Infinity, c1 = -Infinity;
    const seeL = (x, y, z) => { const u = lx(x, y, z), v = ly(x, y, z); a0 = Math.min(a0, u); a1 = Math.max(a1, u); c0 = Math.min(c0, v); c1 = Math.max(c1, v); };
    for (let i = 0; i < N; i++) seeL(wx[i], wy[i], wz[i]);
    for (const s of splats) seeL(s.x, s.y, s.z);
    a0 -= 4; c0 -= 4;
    const LW = Math.max(1, Math.ceil(a1 - a0) + 5), LH = Math.max(1, Math.ceil(c1 - c0) + 5), lb = new Float32Array(LW * LH).fill(-1e9), nop = () => {};
    for (let i = 0; i < T; i++) { const p = i * 3, q = p + 1, s = p + 2; fill(lx(wx[p], wy[p], wz[p]) - a0, ly(wx[p], wy[p], wz[p]) - c0, lz(wx[p], wy[p], wz[p]), lx(wx[q], wy[q], wz[q]) - a0, ly(wx[q], wy[q], wz[q]) - c0, lz(wx[q], wy[q], wz[q]), lx(wx[s], wy[s], wz[s]) - a0, ly(wx[s], wy[s], wz[s]) - c0, lz(wx[s], wy[s], wz[s]), LW, LH, lb, nop); }
    for (const s of splats) disc(lx(s.x, s.y, s.z) - a0, ly(s.x, s.y, s.z) - c0, lz(s.x, s.y, s.z), s.r * LS * 0.8, LW, LH, lb, nop);
    const lit = (x, y, z) => { const X = Math.floor(lx(x, y, z) - a0), Y = Math.floor(ly(x, y, z) - c0), d = lz(x, y, z) + 0.05; let sum = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (X + i < 0 || Y + j < 0 || X + i >= LW || Y + j >= LH || lb[(Y + j) * LW + X + i] <= d) sum++; return sum / 4; };

    // what is nearest at each sample
    const zb = new Float32Array(size).fill(-1e9), id = new Int32Array(size).fill(-1), B1 = new Float32Array(size), B2 = new Float32Array(size);
    for (let i = 0; i < T; i++) {
      const p = i * 3, q = p + 1, s = p + 2, X = (j) => (wx[j] - wy[j]) * 32 * k + ox * ss, Y = (j) => ((wx[j] + wy[j]) * 16 - wz[j] * 39) * k + oy * ss, Z = (j) => (wx[j] + wy[j]) * DEPTH_XY + wz[j] * DEPTH_Z;
      fill(X(p), Y(p), Z(p), X(q), Y(q), Z(q), X(s), Y(s), Z(s), W, H, zb, (j, b1, b2) => { id[j] = i; B1[j] = b1; B2[j] = b2; });
    }
    splats.forEach((s, i) => disc((s.x - s.y) * 32 * k + ox * ss, ((s.x + s.y) * 16 - s.z * 39) * k + oy * ss, (s.x + s.y) * DEPTH_XY + s.z * DEPTH_Z, s.r * 45 * k, W, H, zb, (j) => { id[j] = T + i; }));

    // how much ink each sample holds: kind 1 light, 2 dark or ink, 3 leaf
    const val = new Float32Array(size), kind = new Uint8Array(size), bare = new Uint8Array(size), NX = new Float32Array(size), NY = new Float32Array(size), NZ = new Float32Array(size), out = { ramp: null };
    for (let j = 0; j < size; j++) {
      const i = id[j];
      if (i < 0) continue;
      let px, py, pz, n0, n1, n2, u, v, m;
      if (i < T) {
        const p = i * 3, b1 = B1[j], b2 = B2[j], bb = 1 - b1 - b2, q = i * 6;
        px = wx[p] * bb + wx[p + 1] * b1 + wx[p + 2] * b2; py = wy[p] * bb + wy[p + 1] * b1 + wy[p + 2] * b2; pz = wz[p] * bb + wz[p + 1] * b1 + wz[p + 2] * b2;
        n0 = nx[p] * bb + nx[p + 1] * b1 + nx[p + 2] * b2; n1 = ny[p] * bb + ny[p + 1] * b1 + ny[p + 2] * b2; n2 = nz[p] * bb + nz[p + 1] * b1 + nz[p + 2] * b2;
        u = mesh.uv[q] * bb + mesh.uv[q + 2] * b1 + mesh.uv[q + 4] * b2; v = mesh.uv[q + 1] * bb + mesh.uv[q + 3] * b1 + mesh.uv[q + 5] * b2; m = mesh.mat[i];
      } else { const s = splats[i - T]; px = s.x; py = s.y; pz = s.z; n0 = s.nx; n1 = s.ny; n2 = s.nz; u = px; v = pz; m = s.mat; }
      const len = Math.hypot(n0, n1, n2) || 1; n0 /= len; n1 /= len; n2 /= len;
      if (n0 * 0.61 + n1 * 0.61 + n2 * 0.5 < -0.05) { n0 = -n0; n1 = -n1; n2 = -n2; }       // seen from behind: cloth, open shapes
      NX[j] = n0; NY[j] = n1; NZ[j] = n2;
      const c = cls(m), dn = n0 * SUN[0] + n1 * SUN[1] + n2 * SUN[2], sun = dn > 0 ? dn * lit(px + n0 * 0.03, py + n1 * 0.03, pz + n2 * 0.03) : 0;
      const L = (0.5 + 0.16 * n2 + 0.08 * n1) * (ground ? 0.84 + 0.16 * UK.clamp(pz / 0.3, 0, 1) : 1) + sun * 0.82;
      out.ramp = m.ramp;
      // texture is looked up in model space so it turns with the model
      const tx = m.tex ? m.tex(u, v, px * ct + py * st, -px * st + py * ct, pz, out) : 0;
      let spec = 0;
      if (m.spec && sun > 0) { const hx = SUN[0] + 0.61, hy = SUN[1] + 0.61, hz = SUN[2] + 0.5; spec = Math.pow(Math.max(0, (n0 * hx + n1 * hy + n2 * hz) / Math.hypot(hx, hy, hz)), 18) * m.spec; }
      let d, mark;
      if (c[0] === 'ink') d = 1;
      else if (c[0] === 'dark' && foe && !c[2]) d = !small && L > 1.1 ? 0.875 : 1;      // an enemy is solid ink; a big one has sparse paper dots where the sun strikes full on
      else if (c[0] === 'flat') d = c[1];
      else if (c[0] === 'facet') d = L > 1.1 ? 0 : L > 0.9 ? c[1] : L > 0.62 ? c[1] + 0.25 : L > 0.53 ? 0.75 : 1;
      else if (c[0] === 'dark') d = c[2] ? (L > 1.2 ? 0.625 : L > 0.8 ? 0.75 : L > 0.6 ? 0.875 : 1) : L > 1.26 ? 0.75 : L > 0.92 ? 0.875 : 1;
      else if (c[0] === 'leaf') d = L > 1.12 ? c[1] : L > 0.6 ? c[1] + 0.25 : c[1] + 0.5;
      else { d = c[1] + UK.clamp((1.0 - L) * (c[0] === 'mid' ? 0.62 : 1.0), c[0] === 'mid' ? -0.2 : 0, 0.8); if (tx < -0.2 && d < 0.2 && !foe) d += 0.34; else if (tx < -0.2 && foe && c[0] === 'mid') d += 0.12; d -= spec; }
      if (m.glow >= 1) d = c[1] || 0;
      if (m.print) { const p = m.print(u, v, px * ct + py * st, -px * st + py * ct, pz, d, L); if (p !== undefined) d = p; }      // a pattern of its own: stripes, seams, cracks
      // marks drawn on a surface by hand: joints, planks, shingles, a crack. They may say how lit the spot is and print only there
      if (m.mark && (mark = m.mark(u, v, L, n2)) !== undefined) d = mark;
      val[j] = d; bare[j] = m.glow >= 1 ? 1 : 0; kind[j] = c[0] === 'dark' || c[0] === 'ink' ? 2 : c[0] === 'leaf' ? 3 : 1;
    }

    const tagAt = (j) => (id[j] < T ? mesh.tag[id[j]] : 0);
    // one finished pixel for each ss x ss block, then the lines inside the silhouette
    const pick = (keep, nib) => {
      const data = new Uint8ClampedArray(w * h * 4), Z = new Float32Array(w * h).fill(-1e9), M = new Uint8Array(w * h), J = new Int32Array(w * h).fill(-1);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let n = 0, D = 0, dark = 0, best = -1;
        for (let q = 0; q < ss * ss; q++) { const j = (y * ss + (q / ss | 0)) * W + x * ss + q % ss; if (id[j] < 0 || !keep(id[j])) continue; n++; D += val[j]; if (kind[j] === 2) dark++; if (best < 0 || q === (ss * ss >> 1)) best = j; }
        if (n * 2 < ss * ss) continue;
        const o = y * w + x;
        // an enemy's parts do not blend: a dot belongs to the part that fills most of it, and eyes, teeth and the like to half as much again, so they stay
        if (foe) {
          let light = 0, LD = 0, DD = 0, spark = 0;
          for (let q = 0; q < ss * ss; q++) { const j = (y * ss + (q / ss | 0)) * W + x * ss + q % ss; if (id[j] < 0 || !keep(id[j])) continue; if (kind[j] === 2) DD += val[j]; else { light++; LD += val[j]; if (bare[j]) spark++; } }
          if (light && light + spark < dark + (spark ? 0 : 0.5)) { D = DD; n = dark; } else if (light) { D = LD; n = light; dark = 0; }
        }
        if (nib && id[best] < T && mesh.mat[id[best]].nib) nib[o] = 1;
        J[o] = best; Z[o] = zb[best]; M[o] = dark * 2 > n ? 2 : kind[best] === 3 ? 3 : 1;
        INK.put(data, o * 4, INK.tone(ours ? val[best] : D / n)); data[o * 4 + 3] = 255;      // ours are cut clean, dot by dot: a mark is there or it is not
      }
      // where one part stands before another (a depth break), and where two faces meet (a fold); dark parts get a paper line
      const line = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const o = y * w + x;
        if (J[o] < 0) continue;
        let gap = 0, fold = false, seam = 0;
        for (const q of [o - 1, o + 1, o - w, o + w]) if (J[q] >= 0) {
          if (ours) {
            // a piece before another, or one laid on another: the line goes on the one behind, unless the two already stand apart as ink and paper
            const near = Z[q] - Z[o], other = tagAt(J[q]) !== tagAt(J[o]), dark = M[o] === 2;
            if ((near > 0.17 || (other && (near > 0.004 || (near > -0.004 && tagAt(J[q]) > tagAt(J[o]))))) && (dark ? M[q] === 2 : true)) seam = dark ? 2 : 1;
          }
          gap = Math.max(gap, Z[q] - Z[o]);
          if (q > o) { const a = J[o], c = J[q]; if (NX[a] * NX[c] + NY[a] * NY[c] + NZ[a] * NZ[c] < 0.35 && Math.abs(Z[o] - Z[q]) < 0.12) fold = true; }
        }
        if (ours) { if (seam) line.push([o, seam === 2 ? 255 : 0]); else if (fold && M[o] === 1 && data[o * 4] > 120) line.push([o, 0]); continue; }
        if (gap > (M[o] === 3 ? 0.5 : foe ? (small ? (M[o] === 2 ? 0.4 : 0.22) : 0.16) : tower ? 0.17 : 0.15)) line.push([o, M[o] === 2 ? 255 : 0]);
        else if (fold && foe && M[o] === 2 && !small && data[o * 4] < 40) line.push([o, 255]);      // big dark things show their edges as scratches of paper
        else if (fold && !foe && M[o] === 1 && data[o * 4] > 120) line.push([o, 0]);
      }
      for (const [o, v] of line) INK.put(data, o * 4, v);
      return data;
    };
    // a ring of one tone round the silhouette, n pixels thick
    const ring = (data, v, n = 1) => {
      for (let q = 0; q < n; q++) {
        const add = [], solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0 && !nib[y * w + x], drawn = (x, y) => data[(y * w + x) * 4 + 3] > 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!drawn(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y + 1) || solid(x, y - 1))) add.push((y * w + x) * 4);
        for (const i of add) { INK.put(data, i, v); data[i + 3] = 255; }
      }
    };
    const nib = new Uint8Array(w * h);      // where a single stroke of the pen is all there is (a string, a pole): it gets no outline
    const data = pick(() => true, nib), res = { w, h, ox, oy, data, inked: true };
    if (opts.split && (mesh.layer.some(Boolean) || splats.some((s) => s.layer))) res.front = pick((i) => (i < T ? mesh.layer[i] : splats[i - T].layer));
    // light pieces get a 2-dot ink outline; an enemy 1 dot of ink and then 1 of paper, a big one 2, so a crowd separates
    ring(data, 0);
    if (side === 'unit') ring(data, 255);       // and the keep's own people a dot of paper, so they stand clear of ink
    if (foe) ring(data, 255, small ? 1 : 2); else if (tower && !opts.thin) ring(data, 0);
    if (opts.casing) ring(data, 255, opts.casing);
    if (opts.shadow) res.shadow = castShadow(wx, wy, wz, T, splats, K);
    return res;
  };

  // The shadow on the ground, hard edged: cover is 1 where it falls.
  function castShadow(wx, wy, wz, T, splats, K) {
    const px = (x, y, z) => { const t = Math.max(0, z) / SUN[2], X = x - SUN[0] * t, Y = y - SUN[1] * t; return [(X - Y) * 32 * K, (X + Y) * 16 * K]; };
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    const pts = [], grow = (p, e) => { l = Math.min(l, p[0] - e); r = Math.max(r, p[0] + e); t = Math.min(t, p[1] - e); b = Math.max(b, p[1] + e); };
    for (let i = 0; i < T * 3; i++) { const p = px(wx[i], wy[i], wz[i]); pts.push(p); grow(p, 0); }
    const discs = splats.map((s) => { const p = px(s.x, s.y, s.z), e = s.r * 40 * K; grow(p, e); return [p[0], p[1], e]; });
    if (l === Infinity) return null;
    const ox = Math.ceil(-l) + 3, oy = Math.ceil(-t) + 3, w = Math.ceil(r) + ox + 3, h = Math.ceil(b) + oy + 3, zb = new Float32Array(w * h).fill(-1), nop = () => {};
    for (let i = 0; i < T; i++) { const [p, q, s] = [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]]; fill(p[0] + ox, p[1] + oy, 0, q[0] + ox, q[1] + oy, 0, s[0] + ox, s[1] + oy, 0, w, h, zb, nop); }
    for (const d of discs) disc(d[0] + ox, d[1] + oy, 0, d[2], w, h, zb, nop, 0.5);
    const cover = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) cover[i] = zb[i] === 0 ? 1 : 0;
    return { w, h, ox, oy, cover };
  }
})(globalThis.UK = globalThis.UK || {});
