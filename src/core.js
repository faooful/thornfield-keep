// Shared helpers: math, seeded randomness, noise and the isometric projection. No DOM, so node loads it too.
(function (UK) {
  'use strict';

  UK.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  UK.lerp = (a, b, t) => a + (b - a) * t;
  UK.smooth = (lo, hi, v) => {
    const t = UK.clamp((v - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // The only source of randomness the simulation may use: same seed and same orders, same battle.
  UK.Rng = class {
    constructor(seed) { this.s = (seed >>> 0) || 1; }
    next() {
      this.s = (this.s + 0x6d2b79f5) >>> 0;
      let t = this.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(lo, hi) { return lo + (hi - lo) * this.next(); }
    int(n) { return Math.floor(this.next() * n); }
    pick(list) { return list[this.int(list.length)]; }
  };

  UK.hash2 = (x, y, seed = 0) => {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647 ^ 0x5bd1e995);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // Tileable value noise: one table, sampled bilinearly. The painter reads it millions of times.
  const N = 256;
  const table = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) table[y * N + x] = UK.hash2(x, y, 7);
  UK.noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) * N, y1 = ((yi + 1) & 255) * N;
    const a = table[y0 + x0], b = table[y0 + x1], c = table[y1 + x0], d = table[y1 + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  UK.fbm = (x, y, octaves = 3) => {
    let sum = 0, amp = 0.5, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += UK.noise(x, y) * amp; norm += amp;
      x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; amp *= 0.5;
    }
    return sum / norm;
  };

  // 2:1 isometric projection, in art pixels. x runs down-right, y runs down-left, z is up; one tile is 64 x 32.
  // ZS is what a true 2:1 dimetric camera gives a unit of height: 64 / sqrt(2) * cos(30 degrees).
  UK.ISO = { HW: 32, HH: 16, ZS: 39 };
  UK.toScreen = (x, y, z = 0) => ({ x: (x - y) * 32, y: (x + y) * 16 - z * 39 });
  UK.toWorld = (sx, sy, z = 0) => {
    const s = (sy + z * 39) / 16, d = sx / 32;
    return { x: (s + d) / 2, y: (s - d) / 2 };
  };

  UK.TICK = 1 / 60;
})(globalThis.UK = globalThis.UK || {});
