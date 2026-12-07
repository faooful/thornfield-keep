// Decides what stands where on a map: the hand-placed props and trees in the forests. Everything is drawn in depth order.
(function (UK) {
  'use strict';

  const VARIANTS = { oak: 4, pine: 4, autumn: 3, dead: 2, bush: 3, rock: 4, column: 2 }, TREES = new Set(['oak', 'pine', 'autumn', 'dead']);

  UK.planScenery = (map) => {
    const rng = new UK.Rng(41), { def, W, H } = map, items = [];
    const add = (kind, x, y, extra = {}) => items.push({ kind, x, y, variant: VARIANTS[kind] ? rng.int(VARIANTS[kind]) : 0, phase: 0, ...extra });
    for (const p of def.props) add(p.kind, p.x + (p.kind === 'bridge' ? 0.5 : 0), p.y + (p.kind === 'bridge' ? 0.5 : 0), { data: p });
    add('keep', def.keep[0] + 0.5, def.keep[1] + 0.5);
    const tree = (x, y) => {
      const n = UK.noise(x * 0.35 + 2, y * 0.35), roll = rng.next();
      if (roll < 0.06) return 'bush';
      return n > 0.6 ? (roll < 0.8 ? 'autumn' : 'oak') : n > 0.4 ? (roll < 0.85 ? 'oak' : 'pine') : roll < 0.85 ? 'pine' : 'oak';
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = def.ground[y][x];
      if (k === 'f') for (const [a, b] of [[0.28, 0.3], [0.74, 0.7]]) {
        const X = x + a + rng.range(-0.16, 0.16), Y = y + b + rng.range(-0.16, 0.16);
        if (map.roadDist(X, Y) > 0.95) add(tree(X, Y), X, Y);
      }
      if (k === '^' && rng.next() < 0.5) { const X = x + rng.range(0.2, 0.8), Y = y + rng.range(0.2, 0.8); if (map.buildable[y * W + x] && map.roadDist(X, Y) > 0.95) add('rock', X, Y); }
      if (k === ':' && rng.next() < 0.12 && map.roadDist(x + 0.5, y + 0.5) > 1.4) add('bush', x + rng.range(0.1, 0.9), y + 0.02);
    }
    // the hill is a block on blank paper: nothing grows past its edge or too near the rim, and the woods are thinned so
    // that no tree stands between the viewer and the road (the view looks along -x, -y)
    const kept = items.filter((i) => {
      if (!UK.onBlock(map, i.x, i.y) || (i.kind !== 'keep' && (i.x < 0.3 || i.y < 0.3 || i.x > W - 0.3 || i.y > H + 5))) return false;
      if (!TREES.has(i.kind)) return true;
      for (let k = 0.4; k < 2; k += 0.3) if (map.roadDist(i.x - k, i.y - k) < 0.7) return false;
      return UK.hash2(Math.round(i.x * 50), Math.round(i.y * 50), 5) > 0.3;
    });
    kept.sort((a, b) => a.x + a.y - b.x - b.y);
    return kept;
  };

  // Every distinct picture the plan needs, drawn once.
  UK.scenerySprite = (() => {
    const cache = new Map();
    return (item) => {
      const key = `${item.kind}:${item.variant}:${item.phase}:${item.data && item.data.rot || 0}`;
      let s = cache.get(key);
      if (!s) {
        const m = new UK.Mesh();
        UK.PROPS[item.kind](m, new UK.Rng(101 + item.variant * 17), item.phase, item.data);
        s = UK.renderMesh(m, { shadow: true });
        s.key = key; cache.set(key, s);
      }
      return s;
    };
  })();
})(globalThis.UK = globalThis.UK || {});
