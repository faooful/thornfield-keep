// Little line glyphs for the page around the field, one for each upgrade path, cut to whole dots. Cards, rules and dots are CSS
// (style.css); the letters are src/art/type.js.
(function (UK) {
  'use strict';

  // Line glyphs on an 18 x 18 grid, inked in the current colour: one for each upgrade path, and the status icons.
  const G = {
    arrow: 'M3 15 13 5M8 4h6v6M3 12l3 3', glass: 'M4 2h10M4 16h10M5 2c0 5 8 6 8 14M13 2c0 5-8 6-8 14', eye: 'M1 9c4-6 12-6 16 0-4 6-12 6-16 0M9 6.5a2.5 2.5 0 1 0 .1 0',
    flame: 'M9 1c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-3 2-6 2 1 2 2 2 4 1-2 2-4 1-8', stones: 'M5 11a3.5 3.5 0 1 0 .1 0M13 10a3 3 0 1 0 .1 0M9 2a3.2 3.2 0 1 0 .1 0', gear: 'M9 5.5a3.5 3.5 0 1 0 .1 0M9 1v3M9 14v3M1 9h3M14 9h3M3.3 3.3l2 2M12.7 12.7l2 2M14.7 3.3l-2 2M5.3 12.7l-2 2',
    rune: 'M9 1v16M9 4l5 4-10 4M4 4l5 3', shield: 'M9 1l7 3c0 7-2 10-7 13C4 14 2 11 2 4z', spears: 'M3 16 12 3M12 3l-3 1M12 3v3M15 16 6 3M6 3l3 1M6 3v3', plug: 'M6 2v4M12 2v4M4 6h10v3a5 5 0 0 1-10 0zM9 14v3', banner: 'M4 17V1h10l-3 4 3 4H4', coins: 'M3 5c0-3 12-3 12 0s-12 3-12 0v8c0 3 12 3 12 0V5M3 9c0 3 12 3 12 0', wave: 'M1 6c3-4 5 4 8 0s5 4 8 0M1 12c3-4 5 4 8 0s5 4 8 0', chest: 'M2 8c0-6 14-6 14 0v8H2zM2 9h14M9 8v4', bolt: 'M1 9h13M10 5l5 4-5 4M1 6l3 3-3 3', rail: 'M1 4h14M1 9h14M1 14h14M12 2l3 2-3 2M12 7l3 2-3 2M12 12l3 2-3 2', fang: 'M3 3h12M4 3l2 9 2-9M10 3l2 9 2-9M6 15h6', paw: 'M9 9c3 0 5 3 4 5s-3 1-4 1-3 1-4-1 1-5 4-5M4 6a1.4 2 0 1 0 .1 0M14 6a1.4 2 0 1 0 .1 0M7 3a1.4 2 0 1 0 .1 0M11 3a1.4 2 0 1 0 .1 0', bell: 'M3 14h12c-2-2-1-9-6-10-5 1-4 8-6 10zM9 4V1M7 16a2 2 0 0 0 4 0', replay: 'M4 5a7 7 0 1 1-2 5M4 1v4h4M8 7l4 2.500-4 2.500z', crack: 'M3 2h12v14H3zM9 2l-2 5 4 3-3 6', lock: 'M4 8h10v8H4zM6 8V5a3 3 0 0 1 6 0v3M9 11v2',
  };
  // One of them as paper strokes two dots wide on a clear 18 x 18 canvas, cut hard so no edge is grey.
  UK.glyph = (name) => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 18; c.className = 'glyph'; c.setAttribute('aria-hidden', 'true');
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(new Path2D(G[name] || G.shield));
    const d = g.getImageData(0, 0, 18, 18), [r, gg, b] = UK.INK.paper;
    for (let i = 0; i < d.data.length; i += 4) { const on = d.data[i + 3] > 110; d.data[i] = r; d.data[i + 1] = gg; d.data[i + 2] = b; d.data[i + 3] = on ? 255 : 0; }
    g.putImageData(d, 0, 0);
    return c;
  };
})(globalThis.UK = globalThis.UK || {});
