// Paints a whole map's ground as one picture of tones: a height field seen from the isometric camera, lit by the same sun
// as the models. The hill is a block cut out of the world and standing on blank paper: its cut sides are ink scratched
// like a woodcut, the grass a flat tone, the road bare paper. Also answers how high the ground is anywhere.
(function (UK) {
  'use strict';

  const { noise, clamp, smooth, lerp, hash2, INK } = UK, put = INK.put, tone = INK.tone;
  const G = 8;                           // height samples per tile
  const X0 = -1152, Y0 = -520, W = 2304, H = 1640;      // the part of the isometric plane that is painted
  const DEPTH = 1.25;                    // how far the block's sides go down below the water
  const LO = -32, SPAN = 92;             // tiles covered by the height grid, from LO on both axes
  const GW = SPAN * G;

  // Whether a spot is on the block: the map, and a tongue of land carrying the road in from beyond its edge.
  UK.onBlock = (map, x, y) => {
    const { W: w, H: h, def } = map;
    if (x >= 0 && y >= 0 && x <= w && y <= h) return true;
    const from = def.segments[def.routes[0][0]][0];
    return from[1] > h && y > h - 4 && y < from[1] + 0.4 && Math.abs(x - from[0] - 0.5) < 1.75;
  };

  UK.Terrain = class {
    constructor(map) {
      this.map = map; this.def = map.def;
      this.x0 = X0; this.y0 = Y0; this.w = W; this.h = H;
      this.water = this.def.waterLevel;
    }

    kind(x, y) {
      const i = Math.floor(x), j = Math.floor(y), g = this.def.ground;
      return i >= 0 && j >= 0 && j < g.length && i < g[0].length ? g[j][i] : this.def.outside(x, y).kind;
    }
    level(i, j) {
      const g = this.def.levels;
      return i >= 0 && j >= 0 && j < g.length && i < g[0].length ? +g[j][i] : this.def.outside(i + 0.5, j + 0.5).level;
    }
    wet(i, j) { return this.kind(i + 0.5, j + 0.5) === '~' ? 1 : 0; }

    // ---- the height field ----
    buildHeights() {
      const n = GW * GW;
      this.hg = new Float32Array(n); this.rd = new Float32Array(n).fill(9); this.rh = new Float32Array(n); this.ro = new Float32Array(n); this.ru = new Float32Array(n);
      const LH = this.def.levelHeight, sharp = (t, e) => smooth(0.5 - e, 0.5 + e, t);
      const bil = (fn, x, y, e) => {
        const u = x - 0.5, v = y - 0.5, i = Math.floor(u), j = Math.floor(v), a = sharp(u - i, e), b = sharp(v - j, e);
        const p = fn(i, j), q = fn(i + 1, j), r = fn(i, j + 1), s = fn(i + 1, j + 1);
        return p === q && p === r && p === s ? p : lerp(lerp(p, q, a), lerp(r, s, a), b);
      };
      const level = (i, j) => this.level(i, j), wet = (i, j) => this.wet(i, j);
      // roads first: each keeps its own smooth profile and the land is graded to it
      for (const r of this.map.routes) {
        const raw = Array.from(r.xs, (x, i) => bil(level, x, r.ys[i], 0.3) * LH), win = 30;
        for (let i = 0; i < r.xs.length; i += 2) {
          let sum = 0, c = 0;
          for (let k = -win; k <= win; k += 2) { const j = clamp(i + k, 0, raw.length - 1); sum += raw[j]; c++; }
          const h = sum / c, x = r.xs[i], y = r.ys[i], j = Math.min(i + 2, r.xs.length - 1), dx = r.xs[j] - x || (j === i ? -1 : 0), dy = r.ys[j] - y, len = Math.hypot(dx, dy) || 1;
          const reach = 1.7, gx0 = Math.ceil((x - reach - LO) * G), gx1 = Math.floor((x + reach - LO) * G), gy0 = Math.ceil((y - reach - LO) * G), gy1 = Math.floor((y + reach - LO) * G);
          for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
            const px = LO + gx / G - x, py = LO + gy / G - y, d = Math.hypot(px, py), at = gy * GW + gx;
            if (d < this.rd[at]) { this.rd[at] = d; this.rh[at] = h; this.ro[at] = (px * -dy + py * dx) / len; this.ru[at] = i / r.xs.length; }
          }
        }
      }
      for (let gy = 0; gy < GW; gy++) for (let gx = 0; gx < GW; gx++) {
        const x = LO + gx / G, y = LO + gy / G, at = gy * GW + gx;
        const wx = x + (noise(x * 0.9 + 40, y * 0.9) - 0.5) * 0.55 + (noise(x * 2.7, y * 2.7 + 11) - 0.5) * 0.22, wy = y + (noise(x * 0.9, y * 0.9 + 70) - 0.5) * 0.55 + (noise(x * 2.7 + 31, y * 2.7) - 0.5) * 0.22;
        let h = bil(level, wx, wy, 0.17) * LH + (noise(x * 0.3, y * 0.3) - 0.5) * 0.16;
        const out = this.def.outside(x, y);
        if (out.mountain && (x < 0 || y < 0)) h += Math.pow(noise(x * 0.55 + 5, y * 0.55), 2) * Math.min(4, Math.max(-x, -y) - 2) * 0.5 + (noise(x * 1.7, y * 1.7) - 0.5) * 0.3;
        const road = smooth(1.55, 0.62, this.rd[at]);
        if (road > 0) h = lerp(h, this.rh[at], road);
        const w = bil(wet, wx, wy, 0.42);
        if (w > 0) h = lerp(h, this.water - 0.5, smooth(0.2, 0.8, w));
        this.hg[at] = h;
      }
      this.buildLight();
    }

    buildLight() {
      const n = GW * GW, hg = this.hg;
      const sun = this.sun = new Float32Array(n), S = UK.SUN, sx = S[0], sy = S[1], rise = S[2];
      for (let gy = 0; gy < GW; gy++) for (let gx = 0; gx < GW; gx++) {
        const at = gy * GW + gx, h0 = hg[at];
        let cover = 0;
        for (let k = 1; k <= 14; k++) {
          const t = k * 0.28, X = gx + Math.round(sx * t * G), Y = gy + Math.round(sy * t * G);
          if (X < 0 || Y < 0 || X >= GW || Y >= GW) break;
          cover = Math.max(cover, (hg[Y * GW + X] - h0 - rise * t) * 5 + 0.3);
        }
        sun[at] = 1 - clamp(cover, 0, 1);
      }
    }

    grid(arr, x, y) {
      const u = clamp((x - LO) * G, 0, GW - 1.001), v = clamp((y - LO) * G, 0, GW - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GW + i;
      const p = arr[k], q = arr[k + 1], r = arr[k + GW], s = arr[k + GW + 1];
      return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
    }
    ground(x, y) { return this.grid(this.hg, x, y); }
    // Where feet go: on the ground, on a bridge's planks, or on the water for a ghost.
    heightAt(x, y) {
      const h = this.ground(x, y);
      if (h > this.water + 0.12) return h;
      return this.grid(this.rd, x, y) < 1.2 ? Math.max(h, this.deck) : Math.max(h, this.water);
    }
    get deck() { return this._deck === undefined ? (this._deck = this.bridgeDeck()) : this._deck; }
    bridgeDeck() {
      const b = this.def.props.find((p) => p.kind === 'bridge');
      if (!b) return this.water;
      let top = -9;
      for (let k = -1.3; k <= 1.3; k += 0.1) top = Math.max(top, this.ground(b.x + 0.5 + (b.rot ? 0 : k), b.y + 0.5 + (b.rot ? k : 0)));
      return Math.min(top, this.water + 0.32) + 0.02;
    }

    // ---- what each pixel sees: the top of the block (sAt, zAt) or its cut side (wall: how far below the rim) ----
    cast() {
      const n = W * H, S = this.sAt = new Float32Array(n).fill(NaN), Z = this.zAt = new Float32Array(n), map = this.map;
      this.wall = new Float32Array(n).fill(NaN);
      for (let px = 0; px < W; px++) {
        const d = (X0 + px + 0.5) / 32;
        let top = H, was = false, prevS = 0, prevZ = 0, prevY = 0;
        for (let s = map.W + map.H + 14; s > -2 && top > 0; s -= 1 / 24) {
          const x = (s + d) / 2, y = (s - d) / 2;
          if (!UK.onBlock(map, x, y)) { was = false; continue; }
          const z = Math.max(this.ground(x, y), this.water), py = s * 16 - z * 39 - Y0;
          if (!was) {
            // the near edge of the block: its side runs down from here
            const foot = Math.min(top, Math.round(s * 16 + DEPTH * 39 - Y0));
            for (let q = foot - 1; q >= Math.max(0, Math.ceil(py - 0.5)); q--) this.wall[q * W + px] = q - py;
            top = Math.min(top, Math.max(0, Math.ceil(py - 0.5))); was = true; prevS = s; prevZ = z; prevY = py; continue;
          }
          if (py < top) {
            const to = Math.max(0, Math.ceil(py - 0.5));
            for (let q = top - 1; q >= to; q--) { const t = prevY === py ? 1 : clamp((prevY - q - 0.5) / (prevY - py), 0, 1); S[q * W + px] = prevS + (s - prevS) * t; Z[q * W + px] = prevZ + (z - prevZ) * t; }
            top = Math.min(top, to);
          }
          prevS = s; prevZ = z; prevY = py;
        }
      }
    }

    // ---- tones. Called for bands of rows so the page can show progress ----
    paint(y0, y1) {
      const rgb = this.rgb || (this.rgb = new Uint8ClampedArray(W * H * 4).fill(255)), step = 0.14, S = UK.SUN;
      this.wetMask = this.wetMask || new Uint8Array(W * H); this.kerb = this.kerb || [];
      for (let py = y0; py < y1; py++) for (let px = 0; px < W; px++) {
        const at = py * W + px, k = at * 4, s = this.sAt[at], d = (X0 + px + 0.5) / 32, wall = this.wall[at];
        if (wall === wall) {
          // the cut side: ink, a speckled lip, and seams of rock scratched into it
          const along = px * 0.06, seam = (wall + noise(along, 3) * 10 + noise(px * 0.2, 8) * 2) % 15;
          put(rgb, k, wall < 1.5 ? 0 : wall < 4 ? tone(hash2(px, py, 3) > 0.45 ? 1 : 0.5) : seam < 1 && wall > 10 && noise(px * 0.05, Math.floor((wall + noise(along, 3) * 10) / 15) * 9) > 0.52 ? 255 : 0);
          continue;
        }
        if (s !== s) continue;
        const x = (s + d) / 2, y = (s - d) / 2, z = this.zAt[at], gx = (this.ground(x + step, y) - this.ground(x - step, y)) / (2 * step), gy = (this.ground(x, y + step) - this.ground(x, y - step)) / (2 * step);
        const len = Math.sqrt(gx * gx + gy * gy + 1), nx = -gx / len, ny = -gy / len, nz = 1 / len, steep = 1 - nz, h = this.ground(x, y), fine = noise(x * 14, y * 14) - 0.5, mid = noise(x * 3.1 + 50, y * 3.1) - 0.5, big = noise(x * 0.5 + 7, y * 0.5);
        let t, flat = false;
        const up = this.sAt[at - W], cliffBack = up === up ? s - up > 0.5 : true;
        if (h < this.water - 0.005 && z <= this.water + 0.01) {
          // water: 12/16 with runs of paper dashes, paler over the shallows, a paper line at the shore
          const deep = this.water - h, row = Math.floor(py / 3), run = noise(px * 0.035 + row * 7.3, row * 1.7);
          this.wetMask[at] = deep > 0.1 ? 255 : 0;
          t = deep < 0.05 + mid * 0.04 ? 0 : deep < 0.12 ? 0.5 : py % 3 === 0 && run > 0.6 ? 0.25 : 0.75; flat = true;
        } else {
          const rd = this.grid(this.rd, x, y), edge = UK.RULES.roadHalf + 0.1 + mid * 0.1 + fine * 0.04, kindAt = this.kind(x + mid * 0.5, y + (noise(x * 3.1, y * 3.1 + 20) - 0.5) * 0.5), gap = h < this.water + 0.06;
          const paved = kindAt === 'c' || kindAt === 'k' || this.grid(this.ru, x, y) > 0.8 + mid * 0.1;
          if (steep > 0.3 + fine * 0.1 && rd > edge - 0.1) {
            // cliff: ink, scratched with light strokes that follow the fall of the rock
            const face = nx * S[0] + ny * S[1] + nz * S[2], u = (x - y) * 7 + noise(x * 2, y * 2) * 3, f = u - Math.floor(u), tall = noise(Math.floor(u) * 3.7, z * 1.3), seam = noise(z * 6 + noise(x * 1.6, y * 1.6) * 2, 5);
            t = f < (face > 0.25 ? 0.5 : 0.22) && tall > 0.34 ? (face > 0.25 ? 0.06 : 0.25) : seam > 0.74 ? 0.5 : 1; flat = true;
          } else if (rd < edge && !gap) {
            // road: bare paper with a few broken ruts and a 1-dot ink edge; cobbles drawn as joints near the keep
            const o = Math.abs(this.grid(this.ro, x, y));
            if (paved) t = this.cobble(x * 4.2, y * 4.2, 0.47) < 0.36 ? 0.9 : 0;
            else t = Math.abs(o - 0.2 + mid * 0.05) < 0.022 && noise(x * 5, y * 5) > 0.5 ? 0.6 : hash2(px, py, 9) > 0.994 ? 1 : 0;
            if (rd > edge - 0.045) { t = 1; if (this.grid(this.rd, x + 0.12, y + 0.12) > rd) this.kerb.push(px, py, x, y); }      // the near edge is kept: a big crowd gets it drawn before its feet
            flat = true;
          } else if (h < this.water + 0.14 + mid * 0.1) t = 0.125;
          else if (kindAt === 'c' || kindAt === 'k') { t = this.cobble(x * 4.2, y * 4.2, 0.45) < 0.34 ? 0.9 : 0; flat = true; }
          else if (kindAt === 's') t = Math.sin((y + mid * 0.05) * Math.PI * 6) > 0.2 ? 0.75 : 0.06;       // fields in hatched rows
          else if (kindAt === '^') t = noise(x * 4, y * 4) > 0.7 ? 0.5 : 0.125;
          else if (kindAt === 'f') t = 0.5;                                                                 // woodland floor
          else t = kindAt === ':' || big > 0.66 ? 0.125 : 0.25;                                             // meadow, grass
          const lit = this.grid(this.sun, x, y), dn = nx * S[0] + ny * S[1] + nz * S[2];
          if (lit < 0.5) t = t + (1 - t) * (flat ? 0.3 : 0.45);
          else if (!flat && dn < 0.44) t += 0.25;
          if (!flat && rd < edge + 0.16) t = Math.max(0, t - 0.125);
        }
        if (cliffBack) t = 1;
        put(rgb, k, tone(t));
      }
    }

    // Rounded stones with dark joints.
    cobble(x, y, base) {
      const i = Math.floor(x), j = Math.floor(y);
      let f1 = 9, f2 = 9, id = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const px = i + a + 0.2 + hash2(i + a, j + b, 21) * 0.6 - x, py = j + b + 0.2 + hash2(i + a, j + b, 22) * 0.6 - y, d = px * px + py * py;
        if (d < f1) { f2 = f1; f1 = d; id = hash2(i + a, j + b, 23); } else if (d < f2) f2 = d;
      }
      const joint = Math.sqrt(f2) - Math.sqrt(f1);
      return joint < 0.13 ? base - 0.2 : base + (id - 0.5) * 0.2 + (0.4 - Math.sqrt(f1)) * 0.2;
    }

    // ---- things lying on the ground, painted into it ----
    // A hard shadow: the ground under it takes ink, at most 12/16 of it.
    shadow(sh, x, y, z = this.ground(x, y)) {
      if (!sh || !UK.onBlock(this.map, x, y)) return;
      const p = UK.toScreen(x, y, z), bx = Math.round(p.x) - sh.ox - X0, by = Math.round(p.y) - sh.oy - Y0, rgb = this.rgb, deepest = INK.post(12);
      for (let j = 0; j < sh.h; j++) for (let i = 0; i < sh.w; i++) {
        const X = bx + i, Y = by + j, a = Y * W + X;
        if (!sh.cover[j * sh.w + i] || X < 0 || Y < 0 || X >= W || Y >= H || this.sAt[a] !== this.sAt[a]) continue;
        put(rgb, a * 4, Math.min(rgb[a * 4], Math.max(deepest, rgb[a * 4] * 0.3)));
      }
    }
    stamp(sp, x, y, z = this.ground(x, y)) {
      const p = UK.toScreen(x, y, z), bx = Math.round(p.x) - sp.ox - X0, by = Math.round(p.y) - sp.oy - Y0;
      for (let j = 0; j < sp.h; j++) for (let i = 0; i < sp.w; i++) {
        const X = bx + i, Y = by + j, q = (j * sp.w + i) * 4;
        if (sp.data[q + 3] && X >= 0 && Y >= 0 && X < W && Y < H) { put(this.rgb, (Y * W + X) * 4, sp.data[q]); this.wetMask[Y * W + X] = 0; }
      }
    }

    // Tufts and stones: a few hundred pen strokes, each on a little clearing of paper.
    scatter() {
      const rng = new UK.Rng(77), rgb = this.rgb, size = this.map.W;
      const dot = (X, Y, v) => { if (X >= 0 && Y >= 0 && X < W && Y < H && this.sAt[Y * W + X] === this.sAt[Y * W + X]) put(rgb, (Y * W + X) * 4, v); };
      for (let i = 0; i < 2600; i++) {
        const x = rng.range(0.2, size - 0.2), y = rng.range(0.2, size - 0.2), kind = this.kind(x, y), roll = rng.next(), lean = rng.int(2) ? 1 : -1;
        if (kind !== '.' && kind !== ':') continue;
        const rd = this.grid(this.rd, x, y), z = this.ground(x, y);
        if (rd < 0.72 || z < this.water + 0.16 || Math.abs(this.ground(x + 0.15, y) - z) + Math.abs(this.ground(x, y + 0.15) - z) > 0.1) continue;
        const p = UK.toScreen(x, y, z), X = Math.round(p.x) - X0, Y = Math.round(p.y) - Y0;
        for (let a = -4; a <= 4; a++) for (let b = -4; b <= 1; b++) if (Math.abs(a) + Math.abs(b) < 5) dot(X + a, Y + b, 255);
        if (roll < 0.7) { for (const [a, b] of [[0, 0], [0, -1], [0, -2], [lean, -3], [-2, 0], [-2, -1], [-3, -2], [2, 0], [2, -1], [3, -2]]) dot(X + a, Y + b, 0); }
        else if (kind === ':') { for (const [a, b] of [[0, 1], [0, 0], [-1, -1], [1, -1], [0, -2]]) dot(X + a, Y + b, 0); }
        else { for (const [a, b] of [[-1, 0], [0, 0], [1, 0], [2, 0], [-2, -1], [2, -1], [-1, -2], [0, -2], [1, -2]]) dot(X + a, Y + b, 0); }
      }
    }

    release() { this.sAt = this.zAt = this.wall = this.rgb = this.rh = this.ru = this.ro = this.sun = null; }
  };
})(globalThis.UK = globalThis.UK || {});
