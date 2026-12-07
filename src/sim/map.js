// Turns map data into what the simulation needs: smooth routes to walk and the tiles that take a tower.
(function (UK) {
  'use strict';

  const STEP = 1 / 16;        // distance between stored points along a route, in tiles
  const CORNER = 0.75;        // radius of a rounded corner

  // Tile coordinates to a smooth centre line: straight runs with rounded corners.
  function roundedLine(points) {
    const p = points.map(([x, y]) => [x + 0.5, y + 0.5]);
    const out = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
      const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const r = Math.min(CORNER, la / 2, lc / 2);
      const s = [b[0] + (a[0] - b[0]) * r / la, b[1] + (a[1] - b[1]) * r / la];
      const e = [b[0] + (c[0] - b[0]) * r / lc, b[1] + (c[1] - b[1]) * r / lc];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8, u = 1 - t;
        out.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]);
      }
    }
    out.push(p[p.length - 1]);
    return out;
  }

  // A route sampled at even steps, so a position is a lookup.
  function sample(line) {
    const xs = [], ys = [];
    let carry = 0;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i];
      const len = Math.hypot(bx - ax, by - ay);
      let d = carry;
      for (; d < len; d += STEP) { xs.push(ax + (bx - ax) * d / len); ys.push(ay + (by - ay) * d / len); }
      carry = d - len;
    }
    const last = line[line.length - 1];
    xs.push(last[0]); ys.push(last[1]);
    return { xs: Float32Array.from(xs), ys: Float32Array.from(ys), length: (xs.length - 1) * STEP };
  }

  UK.compileMap = (id) => {
    const def = UK.MAPS[id];
    const H = def.ground.length, W = def.ground[0].length;
    const routes = def.routes.map((names) => {
      const pts = [];
      for (const name of names) for (const p of def.segments[name]) {
        const prev = pts[pts.length - 1];
        if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) pts.push(p);
      }
      return sample(roundedLine(pts));
    });

    // Each tile's nearest road, once: the shapes the buildable mask and the painter share.
    const roadDist = (x, y) => {
      let best = Infinity;
      for (const r of routes) for (let i = 0; i < r.xs.length; i += 4) {
        const dx = r.xs[i] - x, dy = r.ys[i] - y, d = dx * dx + dy * dy;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    };
    const open = '.:s^';
    const blocking = new Set(['mill', 'ruin', 'house', 'well', 'tent', 'cart', 'rock', 'shrine', 'hay', 'barrels', 'column', 'stump', 'milestone', 'banner']);
    const buildable = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let why = '';
      if (def.ground[y][x] === '~') why = 'water';
      else if (!open.includes(def.ground[y][x])) why = 'blocked';
      if (!why && roadDist(x + 0.5, y + 0.5) < UK.RULES.buildClear) why = 'road';
      buildable.push(why);
    }
    for (const p of def.props) {
      if (!blocking.has(p.kind)) continue;
      const big = p.kind === 'mill' || p.kind === 'house' || p.kind === 'ruin' ? 0.8 : 0.1;
      for (let y = Math.floor(p.y - big); y <= Math.floor(p.y + big); y++) for (let x = Math.floor(p.x - big); x <= Math.floor(p.x + big); x++) {
        if (x >= 0 && y >= 0 && x < W && y < H && !buildable[y * W + x]) buildable[y * W + x] = 'blocked';
      }
    }
    return { id, def, W, H, routes, buildable, roadDist, at: (route, dist, out) => pointAt(routes[route], dist, out) };
  };

  // Position and heading at a distance along a route.
  function pointAt(r, dist, out = {}) {
    const last = r.xs.length - 1;
    const f = UK.clamp(dist / STEP, 0, last - 0.001), i = Math.floor(f), t = f - i;
    out.x = r.xs[i] + (r.xs[i + 1] - r.xs[i]) * t;
    out.y = r.ys[i] + (r.ys[i + 1] - r.ys[i]) * t;
    const j = Math.min(last, i + 4), k = Math.max(0, i - 4);
    out.hx = r.xs[j] - r.xs[k]; out.hy = r.ys[j] - r.ys[k];
    const len = Math.hypot(out.hx, out.hy) || 1;
    out.hx /= len; out.hy /= len;
    return out;
  }
})(globalThis.UK = globalThis.UK || {});
