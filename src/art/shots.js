// What towers throw, and the marks that stand for what used to glow (a buff, a toll, the spire's crystal), drawn dot by dot.
// UK.drawShots(assets, { picture, keyline, add, mesh }) adds them to assets.fx; the helpers are buildFx's (src/view/assets.js).
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2;

  UK.drawShots = (assets, { picture, keyline, add, mesh }) => {
    const { fx } = assets;

    // ---- arrows and bolts, from 32 sides: a shaft, a head, feathers. `light` ones are paper in an ink line. ----
    const shaft = ({ n = 23, long = 8, thick = 0, head = 2.2, size = 5, barb = 0, ribbon = 0, band = 0, light = false }) => Array.from({ length: 32 }, (_, i) => {
      const a = i / 32 * TAU, c = Math.cos(a), s = Math.sin(a), tip = long + 1;
      const body = (t, o) => Math.abs(t) <= long && Math.abs(o) <= thick + 0.5;
      const point = (t, o) => t <= tip && t >= tip - size && Math.abs(o) <= (tip - t) / size * head + 0.4 + (barb && t < tip - size + 2 ? barb : 0);
      const feathers = (t, o) => t >= -long - 1 && t <= -long + 4 && Math.abs(Math.abs(o) - (1.2 + thick + (-long + 4 - t) * 0.3)) < 0.75;
      const ring = (t, o) => band && Math.abs(t - 1) <= 1 && Math.abs(o) <= thick + 2.4;
      const tail = (t, o) => ribbon && t < -long && t > -long - ribbon && Math.abs(o - Math.sin(t * 0.9) * 1.6) < 1;
      const sp = picture(n, n, (x, y, px, py) => {
        const u = px - (n >> 1), v = py - (n >> 1), t = u * c + v * s, o = v * c - u * s;
        return body(t, o) || point(t, o) || feathers(t, o) || ring(t, o) || tail(t, o) ? [light && !feathers(t, o) ? 0 : 1] : null;
      });
      return add(light ? keyline(keyline(sp, 0), 255) : keyline(sp, 255));
    });
    Object.assign(fx, {
      arrow: shaft({}), broadhead: shaft({ n: 27, long: 9, head: 4, size: 7, barb: 0.8 }), arrowRed: shaft({ n: 33, ribbon: 6 }), arrowGold: shaft({ n: 25, long: 9, band: 1, head: 2.6 }),
      bolt: shaft({ n: 37, long: 14, thick: 0.6, head: 3, size: 8 }), boltHeavy: shaft({ n: 43, long: 16, thick: 1, head: 5, size: 10, barb: 1 }), boltGold: shaft({ n: 45, long: 17, thick: 1.2, head: 5, size: 11, light: true }),
    });

    // ---- stones: the same paper balls that lie by the trebuchet; a burning one is a flame with an ink heart ----
    fx.boulder = Array.from({ length: 8 }, (_, i) => mesh((m) => { m.turn(i * 0.5).pitch(i * 0.78); UK.boulder(m, 0.19, new UK.Rng(9), 'kPaper'); }, { ground: false, side: 'tower' }));
    fx.hotBoulder = Array.from({ length: 8 }, (_, i) => add(keyline(keyline(picture(17, 27, (x, y, px, py) => {
      const u = px - 8, v = py - 18, w = Math.sin(v * 0.5 + i / 8 * TAU) * (v < 0 ? -v * 0.14 : 0);
      if (Math.hypot(u, v - 1) < 4.2) return [1];
      const r = v >= 0 ? 7.4 : Math.max(0, 7.4 * (1 + v / 19));
      return (v >= 0 ? Math.hypot(u, v) < r : Math.abs(u - w) < r) ? [0] : null;
    }), 0), 255)));

    // ---- magic: a star in a ring; a lock's bars; a great star of eight ----
    const star = (n, rays, core, sharp) => add(keyline(picture(n, n, (x, y, px, py) => {
      const u = px - (n >> 1), v = py - (n >> 1), r = Math.hypot(u, v), k = Math.abs(((Math.atan2(v, u) / TAU * rays) % 1 + 1.5) % 1 - 0.5) * 2, R = n / 2;
      if (r < core) return [0];
      if (r < core + 1.6) return [1];
      return r < R * (1 - k * sharp) ? [1] : null;
    }), 255));
    fx.orb = star(17, 4, 2.6, 1.9);
    fx.orbVerdict = star(27, 8, 3.8, 1.15);
    fx.orbLock = add(keyline(picture(17, 17, (x, y, px, py) => { const u = px - 8, v = py - 8, r = Math.hypot(u, v); return r < 8.4 && r > 6 ? [1] : r < 2.6 ? [1] : r <= 6 ? [Math.abs(u) < 1 || Math.abs(v) < 1 ? 1 : 0] : null; }), 255));
    fx.spot = add(picture(18, 9, (x, y) => (Math.hypot(x, y) < 0.95 ? [0.75] : null)));

    // ---- for what used to glow ----
    // a halo: paper that thins out by dots, and the rays an engraver puts round a light, in six lengths
    fx.halo = add(picture(60, 60, (x, y) => { const r = Math.hypot(x, y); return r < 1 ? [0, UK.clamp((1 - r) * 1.3, 0, 0.75)] : null; }));
    fx.rays = Array.from({ length: 6 }, (_, f) => add(picture(65, 65, (x, y, px, py) => {
      const u = px - 32, v = py - 32, r = Math.hypot(u, v), n = 16, q = Math.atan2(v, u) / TAU * n, i = Math.round(q), off = Math.abs(q - i) / n * TAU * r;
      const near = 22, far = (i & 1 ? 26 : 29) + f * 0.5 * (i & 1 ? -1 : 1);
      if (r < near || r > far) return null;
      return off < 0.6 ? [1] : off < 1.7 ? [0] : null;
    })));
    // under a hurried tower: a ring of ticks on paper, like the rim of a watch
    fx.hurry = Array.from({ length: 8 }, (_, f) => add(picture(84, 43, (x, y, px, py) => {
      const r = Math.hypot(x, y), q = Math.atan2(y, x) / TAU * 24 + f / 8, on = ((q % 1) + 1) % 1 < 0.45;
      return r > 0.985 || r < 0.8 ? null : r > 0.94 || r < 0.845 || !on ? [0] : [1];
    })));
    // a toll: three arcs of sound on each side of the bell, in ink on paper
    fx.toll = Array.from({ length: 10 }, (_, f) => add(picture(141, 61, (x, y, px, py) => {
      const u = px - 70, v = py - 30, r = Math.hypot(u, v * 1.15), side = Math.abs(Math.atan2(v, Math.abs(u)));
      for (let k = 0; k < 3; k++) { const R = 30 + k * 11 + f * 1.1, w = 0.62 - k * 0.04; if (side > w || R > 69) continue; const d = Math.abs(r - R); if (d < 1.1) return [1]; if (d < 2.4) return [0]; }
      return null;
    })));
  };
})(globalThis.UK = globalThis.UK || {});
