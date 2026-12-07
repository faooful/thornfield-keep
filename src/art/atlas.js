// Packs finished pictures into a few large canvases and hands back where each one is. Sprites are drawn with
// UK.blit(ctx, sprite, x, y): (x, y) is where the model's feet stand. Pictures are tones (src/art/palette.js); one that was
// shaded some other way (not `inked`) is turned into tones by its brightness as it is packed.
(function (UK) {
  'use strict';

  const SIZE = 2048, INK = UK.INK;

  UK.Atlas = class {
    constructor() { this.sheets = []; this.count = 0; }
    page() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      this.sheets.push({ canvas, ctx: canvas.getContext('2d'), x: 0, y: 0, row: 0 });
      return this.sheets[this.sheets.length - 1];
    }
    place(w, h) {
      let s = this.sheets[this.sheets.length - 1] || this.page();
      if (s.x + w > SIZE) { s.x = 0; s.y += s.row + 1; s.row = 0; }
      if (s.y + h > SIZE) s = this.page();
      const at = { canvas: s.canvas, ctx: s.ctx, x: s.x, y: s.y };
      s.x += w + 1; s.row = Math.max(s.row, h);
      this.count++;
      return at;
    }
    add(sp, data = sp.data) {
      if (!sp.inked) UK.toTones(data);
      const at = this.place(sp.w, sp.h);
      at.ctx.putImageData(new ImageData(data, sp.w, sp.h), at.x, at.y);
      return { img: at.canvas, x: at.x, y: at.y, w: sp.w, h: sp.h, ox: sp.ox, oy: sp.oy };
    }
    // A hard shadow as solid ink, `depth` of it: the view lays it on the ground at that strength, and the press dots it.
    addShadow(sh, depth = 0.7) {
      if (!sh) return null;
      const data = new Uint8ClampedArray(sh.w * sh.h * 4);
      for (let i = 0; i < sh.cover.length; i++) if (sh.cover[i]) data[i * 4 + 3] = depth * 255;
      return this.add({ ...sh, inked: true }, data);
    }
  };
  // A coloured picture to tones, in place, by brightness.
  UK.toTones = (data) => { for (let i = 0; i < data.length; i += 4) if (data[i + 3]) INK.put(data, i, INK.tone(1.1 - (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 200)); };

  UK.blit = (ctx, s, x, y) => ctx.drawImage(s.img, s.x, s.y, s.w, s.h, (x | 0) - s.ox, (y | 0) - s.oy, s.w, s.h);
})(globalThis.UK = globalThis.UK || {});
