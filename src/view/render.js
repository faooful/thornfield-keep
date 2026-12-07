// Draws the battle. Reads the sim, never changes it. The world is drawn in tones (src/art/palette.js) at art resolution
// into a small canvas; the press then turns it into ink and paper with the dither locked to the map and enlarges it by a
// whole number of screen pixels, so every dot stays square. The press runs on the GPU, or on the CPU without WebGL.
(function (UK) {
  'use strict';

  const TAU = Math.PI * 2, INK = UK.INK;

  // The press on the GPU: one triangle over the screen; each screen pixel finds its dot, reads its tone and compares it
  // with the Bayer matrix at that dot's place on the map. The same rule as UK.INK.press.
  const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAGMENT = `precision highp float;
uniform sampler2D tones;uniform vec2 size,offset,phase;uniform float scale,devH;uniform vec3 paper,ink;
float m2(vec2 q){return q.y<.5?(q.x<.5?0.:2.):(q.x<.5?3.:1.);}
void main(){
  vec2 t=floor((vec2(gl_FragCoord.x,devH-gl_FragCoord.y)-offset)/scale);
  vec4 c=texture2D(tones,(t+.5)/size);
  float x=(255.-floor((c.r+c.g)*127.5+.001))/255.*16.;
  float n=x<.5?0.:x<1.5?1.:x<14.5?clamp(2.*floor(x/2.+.5),2.,14.):x<15.5?15.:16.;
  vec2 q=mod(t+phase,4.);
  gl_FragColor=vec4(n>4.*m2(mod(q,2.))+m2(floor(q/2.))?ink:paper,1.);
}`;
  class GpuPress {
    constructor(canvas) {
      this.canvas = canvas;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; });
      canvas.addEventListener('webglcontextrestored', () => this.init());
      this.init();
    }
    init() {
      const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
      this.gl = gl; this.tw = this.th = 0;
      if (!gl) return;
      const shader = (kind, src) => { const sh = gl.createShader(kind); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
      const prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { this.gl = null; return; }
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      this.u = {}; for (const k of ['size', 'offset', 'phase', 'scale', 'devH', 'paper', 'ink']) this.u[k] = gl.getUniformLocation(prog, k);
      gl.uniform3f(this.u.paper, ...INK.paper.map((v) => v / 255)); gl.uniform3f(this.u.ink, ...INK.ink.map((v) => v / 255));
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    // world: the canvas of tones; (ox, oy) its corner on the map; (dx, dy) where that corner lands on the screen
    print(world, ox, oy, dx, dy, scale) {
      const gl = this.gl;
      if (!gl) return;
      if (this.tw !== world.width || this.th !== world.height) { this.tw = world.width; this.th = world.height; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, world); }
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, world);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.uniform2f(this.u.size, world.width, world.height); gl.uniform2f(this.u.offset, dx, dy); gl.uniform2f(this.u.phase, ox & 3, oy & 3);
      gl.uniform1f(this.u.scale, scale); gl.uniform1f(this.u.devH, this.canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  // The same on the CPU, where there is no WebGL.
  class CpuPress {
    constructor(canvas) { this.ctx = canvas.getContext('2d', { alpha: false }); }
    print(world, ox, oy, dx, dy, scale) {
      const g = world.getContext('2d'), img = g.getImageData(0, 0, world.width, world.height);
      INK.press(img.data, world.width, world.height, ox & 3, oy & 3);
      g.putImageData(img, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(world, 0, 0, world.width, world.height, dx, dy, world.width * scale, world.height * scale);
    }
  }

  UK.Camera = class {
    constructor(terrain) { this.t = terrain; this.x = 0; this.y = 380; this.scale = 2; this.vw = 800; this.vh = 600; }
    resize(cssW, cssH, dpr) {
      this.dpr = dpr; this.devW = Math.round(cssW * dpr); this.devH = Math.round(cssH * dpr);
      this.min = Math.max(1, Math.ceil(Math.max(this.devW / (this.t.w - 8), this.devH / (this.t.h - 8))));
      this.max = Math.max(this.min + 1, Math.round(4 * dpr / 2 + 1));
      this.setScale(this.wanted || (dpr >= 1.5 ? Math.floor(dpr * 1.5) : 1));      // the reference's dot: 3 screen pixels on a 2x screen
    }
    setScale(s) {
      this.scale = UK.clamp(s, this.min, this.max);
      this.vw = Math.ceil(this.devW / this.scale); this.vh = Math.ceil(this.devH / this.scale);
      this.settle();
    }
    zoom(by, atX = this.devW / 2, atY = this.devH / 2) {
      const bx = this.x + (atX - this.devW / 2) / this.scale, byy = this.y + (atY - this.devH / 2) / this.scale;
      this.setScale(this.scale + by); this.wanted = this.scale;
      this.x = bx - (atX - this.devW / 2) / this.scale; this.y = byy - (atY - this.devH / 2) / this.scale;
      this.settle();
    }
    pan(dx, dy) { this.x += dx; this.y += dy; this.settle(); }
    settle() {
      const { t } = this, hw = this.vw / 2 + 2, hh = this.vh / 2 + 2;
      this.x = UK.clamp(this.x, t.x0 + hw, t.x0 + t.w - hw); this.y = UK.clamp(this.y, t.y0 + hh, t.y0 + t.h - hh);
    }
    // CSS pixels to a spot on the ground: search down the line of sight for where it meets the hill
    pick(cx, cy) {
      const sx = this.x + (cx * this.dpr - this.devW / 2) / this.scale, sy = this.y + (cy * this.dpr - this.devH / 2) / this.scale;
      for (let z = 4; z >= -0.6; z -= 0.02) {
        const p = UK.toWorld(sx, sy, z);
        if (this.t.ground(p.x, p.y) >= z || z <= this.t.water) return p;
      }
      return UK.toWorld(sx, sy, 0);
    }
    toCss(x, y, z) {
      const p = UK.toScreen(x, y, z);
      return { x: ((p.x - this.x) * this.scale + this.devW / 2) / this.dpr, y: ((p.y - this.y) * this.scale + this.devH / 2) / this.dpr };
    }
  };

  UK.Renderer = class {
    constructor(canvas, assets) {
      this.canvas = canvas; this.press = new GpuPress(canvas);
      if (!this.press.gl) this.press = new CpuPress(canvas);
      this.world = document.createElement('canvas'); this.w = this.world.getContext('2d', { alpha: false, willReadFrequently: this.press instanceof CpuPress });
      this.a = assets; this.t = assets.terrain; this.camera = new UK.Camera(this.t); this.fx = new UK.Fx(assets);
      this.time = 0; this.aims = new Map(); this.footing = new Map(); this.shields = new Map(); this.ghosts = new WeakMap(); this.lifted = new WeakMap(); this.crowd = 0; this.gloom = [0, 0, 0, 0]; this.hush = new Map();
      this.props = assets.items.filter((i) => !i.baked && i.kind !== 'bridge').map((i) => ({ depth: i.x + i.y, item: i, sprite: assets.scenerySprite(i), x: i.x, y: i.y, z: this.t.heightAt(i.x, i.y) }));
      this.list = []; this.labels = [];
    }
    resize(cssW, cssH, dpr) {
      this.camera.resize(cssW, cssH, dpr);
      this.canvas.width = this.camera.devW; this.canvas.height = this.camera.devH;
      this.canvas.style.width = `${cssW}px`; this.canvas.style.height = `${cssH}px`;
    }

    // alpha: how far between the last tick and the next. look: { hover, placing, selected } from the page.
    draw(sim, alpha, dt, look) {
      const cam = this.camera, { w: g, a, t } = this;
      this.time += dt;
      if (this.sim !== sim) { this.sim = sim; this.shields.clear(); this.hush.clear(); this.gloom.fill(0); this.crowd = 0; }
      const W = cam.vw + 2, H = cam.vh + 2;
      if (this.world.width !== W || this.world.height !== H) { this.world.width = W; this.world.height = H; }
      const camX = cam.x - cam.devW / (2 * cam.scale), camY = cam.y - cam.devH / (2 * cam.scale), ox = Math.floor(camX), oy = Math.floor(camY);
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
      g.drawImage(a.ground, ox - t.x0, oy - t.y0, W, H, 0, 0, W, H);
      g.setTransform(1, 0, 0, 1, -ox, -oy);
      this.view = { l: ox - 140, r: ox + W + 140, t: oy - 60, b: oy + H + 230 };

      this.drawWater(g);
      for (const d of this.fx.decals) { const p = UK.toScreen(d.x, d.y, d.z); g.globalAlpha = Math.min(1, (d.life - d.t) / 2, d.t * 8); UK.blit(g, d.sprite, p.x, p.y); }
      g.globalAlpha = 1;
      UK.drawGloom(g, this, sim, dt);
      this.drawGroundMarks(g, sim, look);
      this.drawEntities(g, sim, alpha, dt, look);
      this.drawFx(g);
      this.drawLabels(g, sim, dt);

      const s = cam.scale;
      this.press.print(this.world, ox, oy, Math.round((ox - camX) * s), Math.round((oy - camY) * s), s);
    }

    inView(x, y) { const v = this.view; return x > v.l && x < v.r && y > v.t && y < v.b; }

    // drifting dashes of paper on the water, which grow and shrink a dot at a time
    drawWater(g) {
      g.fillStyle = '#fff';
      for (const q of this.a.glints) {
        if (!this.inView(q.x, q.y)) continue;
        const f = ((this.time + q.t) % q.d) / q.d, n = Math.round(Math.sin(f * Math.PI) ** 2 * q.w);
        if (n > 1) g.fillRect(Math.round(q.x + f * 5), q.y, n, 1);
      }
    }

    // A circle on the ground that follows the lie of the land: a ring of ink on a paper casing, dashed when it is a reach;
    // with only a fill, a shade of ink. The colours asked for only say which.
    ring(g, x, y, r, stroke, fill, dash) {
      g.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = i / 72 * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, p = UK.toScreen(px, py, this.t.heightAt(px, py));
        if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
      }
      if (fill && !stroke) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fill(); }
      if (stroke) { g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 2; g.setLineDash(dash ? [7, 4] : []); g.strokeStyle = '#000'; g.stroke(); g.setLineDash([]); g.lineWidth = 1; }
    }
    // The spots of a line drawn dot by dot through points on the ground, so its edges are hard: [x, y, how far along].
    dots(points) {
      const out = []; let far = 0;
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1], [x1, y1] = points[i], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        for (let k = 0; k < n; k++) out.push([Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), far++]);
      }
      return out;
    }
    spots(g, color, dots, size, keep) { g.fillStyle = color; const o = size >> 1; for (const [x, y, k] of dots) if (!keep || keep(k)) g.fillRect(x - o, y - o, size, size); }
    at(x, y) { const p = UK.toScreen(x, y, this.t.heightAt(x, y)); return [p.x, p.y]; }
    // A tower's reach, following the lie of the land: ink on a paper casing. `range` is dashed, `more` (what an upgrade would
    // add) dotted, `least` (too near to hit) a fine dotted ring round a shade, `no` (cannot stand here) a broken row of spots.
    reach(g, x, y, r, kind) {
      const n = Math.max(48, Math.round(r * 40)), pts = [];
      for (let i = 0; i <= n; i++) { const a = i / n * TAU; pts.push(this.at(x + Math.cos(a) * r, y + Math.sin(a) * r)); }
      if (kind === 'least') { g.beginPath(); for (const [px, py] of pts) g.lineTo(px, py); g.closePath(); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill(); }
      const d = this.dots(pts), [on, gap, size] = { range: [8, 5, 2], more: [2, 4, 2], least: [2, 3, 1], no: [2, 8, 3], here: [99, 0, 2] }[kind], every = on + gap, ink = (k) => k % every < on;
      this.spots(g, '#fff', d, size + 2, kind === 'range' || kind === 'here' || kind === 'least' ? null : ink);
      this.spots(g, '#000', d, size, ink);
    }
    // A tile's edge in ink inside a line of paper. `open`: only its corners, where a tower may stand. `on`: the chosen one,
    // filled with paper. `no`: shaded and struck out.
    tile(g, x, y, kind) {
      const c = [[0.05, 0.05], [0.95, 0.05], [0.95, 0.95], [0.05, 0.95]].map(([a, b]) => this.at(x + a, y + b)), edge = this.dots([...c, c[0]]);
      if (kind === 'open') {
        for (let i = 0; i < 4; i++) for (const j of [1, 3]) { const [ax, ay] = c[i], [bx, by] = c[(i + j) & 3], d = this.dots([[ax, ay], [ax + (bx - ax) * 0.28, ay + (by - ay) * 0.28]]); this.spots(g, '#fff', d, 4); this.spots(g, '#000', d, 2); }
        return;
      }
      if (kind === 'on' || kind === 'no') { g.beginPath(); for (const p of c) g.lineTo(p[0], p[1]); g.closePath(); g.fillStyle = kind === 'on' ? '#fff' : '#3f3f3f'; g.fill(); }
      this.spots(g, '#fff', edge, 5); this.spots(g, '#000', edge, kind === 'lent' ? 1 : 3, kind === 'lent' ? (k) => k % 6 < 4 : null);
      if (kind === 'no') for (const i of [0, 1]) { const d = this.dots([c[i], c[i + 2]]); this.spots(g, '#fff', d, 4); this.spots(g, '#000', d, 2); }
    }

    drawGroundMarks(g, sim, look) {
      const { placing, hover, selected } = look;
      if (placing && hover) {
        const { W, H } = sim.map, R = 4, hx = hover.tx, hy = hover.ty;
        for (let y = Math.max(0, hy - R); y <= Math.min(H - 1, hy + R); y++) for (let x = Math.max(0, hx - R); x <= Math.min(W - 1, hx + R); x++) if ((x !== hx || y !== hy) && Math.hypot(x - hx, y - hy) <= R + 0.3 && !sim.blockAt(x, y)) this.tile(g, x, y, 'open');
        const why = sim.canPlace(placing, hx, hy), ok = !why || why === 'gold', s = UK.towerStats(placing, [0, 0, 0]), size = UK.TOWERS[placing].size;
        this.tile(g, hx, hy, ok ? 'on' : 'no');
        if (s.minRange) this.reach(g, hx + size / 2, hy + size / 2, s.minRange, 'least');
        this.reach(g, hx + size / 2, hy + size / 2, s.range, ok ? 'range' : 'no');
        if (s.attack === 'men') { const p = sim.rallySpot(hx + size / 2, hy + size / 2, s.range); if (p) this.reach(g, p.x, p.y, 0.5, 'here'); }
      }
      if (look.rally && hover && selected) {
        const p = sim.roadNear(hover.x, hover.y, 0.9), ok = p && Math.hypot(p.x - selected.x, p.y - selected.y) <= selected.stats.range;
        this.reach(g, ok ? p.x : hover.x, ok ? p.y : hover.y, 0.5, ok ? 'here' : 'no');
      }
      if (selected) {
        const s = selected.stats;
        if (s.minRange) this.reach(g, selected.x, selected.y, s.minRange, 'least');
        this.reach(g, selected.x, selected.y, sim.rangeOf(selected), 'range');
        // what the upgrade under the pointer would reach
        if (look.preview !== null && look.preview !== undefined && selected.tiers[look.preview] < 4) {
          const tiers = selected.tiers.slice(); tiers[look.preview]++;
          const r = UK.towerStats(selected.type, tiers).range + (selected.rangeBuff || 0);
          if (Math.abs(r - s.range) > 0.01) this.reach(g, selected.x, selected.y, r, 'more');
        }
        if (s.auraRate || s.auraRange || s.auraDetect || s.echo) for (const t of sim.towers) if (t !== selected && Math.hypot(t.x - selected.x, t.y - selected.y) <= s.range) this.tile(g, t.tx, t.ty, 'lent');
        this.tile(g, selected.tx, selected.ty, 'on');
        if (selected.rally && selected.rally.road && s.attack === 'men') this.reach(g, selected.rally.x, selected.rally.y, 0.3, 'here');
      }
      for (const z of sim.zones) { g.globalAlpha = Math.min(1, z.time, (z.full - z.time) * 3); this.ring(g, z.x, z.y, z.r, null, 'rgba(190,70,20,.3)'); g.globalAlpha = 1; }
      for (const r of this.fx.rings) {
        const f = r.t / r.life; g.globalAlpha = Math.min(1, r.t * 5) * (1 - f) * 0.7;      // eases in as it spreads: a bell's three at once must not jump
        this.ring(g, r.x, r.y, r.r * (0.4 + 0.6 * Math.sqrt(f)), UK.css(r.color, 6)); g.globalAlpha = 1;
      }
    }

    drawEntities(g, sim, alpha, dt, look) {
      const list = this.list, { a, t } = this;
      list.length = 0;
      for (const p of this.props) list.push(p);
      // how big the crowd is, from 0 (a wave) to 1 (a flood): it loses its shadows and gets the road's near edge before its feet
      this.crowd += UK.clamp(UK.clamp((sim.enemies.length - 80) / 80, 0, 1) - this.crowd, -dt * 0.7, dt * 0.7);
      if (this.crowd > 0.02) for (const k of a.kerbs) if (this.inView(k.x, k.y)) list.push(k);
      for (const tower of sim.towers) list.push({ depth: tower.x + tower.y, tower });
      if (look.placing && look.hover) { const s = UK.TOWERS[look.placing].size; list.push({ depth: look.hover.tx + look.hover.ty + s, ghost: look.placing, x: look.hover.tx + s / 2, y: look.hover.ty + s / 2 }); }
      // shadows lie under everything
      for (const tower of sim.towers) { const s = a.tower(tower.type, tower.tiers), p = UK.toScreen(tower.x, tower.y, t.heightAt(tower.x, tower.y)); if (s.shadow) UK.blit(g, s.shadow, p.x, p.y); }
      for (const e of sim.enemies) {
        const x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha, z = t.heightAt(x, y), p = UK.toScreen(x, y, z);
        if (!this.inView(p.x, p.y)) continue;
        const kit = a.kitOf(e), dir = a.walkDir(e.hx, e.hy), fade = e.free ? 1 : UK.clamp((e.dist - 1.2) / 1.6, 0, 1), { sprite, shadow } = UK.foePicture(a, e, kit, dir, this.time);
        if (shadow && !e.free) { g.globalAlpha = fade * (e.rising === undefined ? 1 : UK.clamp(e.rising, 0, 1)) * (1 - this.crowd * 0.75); UK.blit(g, shadow, p.x, p.y); }
        list.push({ depth: x + y, enemy: e, kit, dir, sprite, r: this, near: fade, gx: p.x, gy: p.y, sx: p.x, sy: p.y - (e.def.hover || 0) * 39 - (e.def.hover ? Math.sin(e.age * 2.4 + e.id) * 2 : 0), fade });
      }
      for (const tower of sim.towers) {
        if (!tower.units) continue;
        for (const u of tower.units) {
          if (u.down > 0) continue;
          const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha, ground = t.heightAt(x, y);
          // feet ease up and down a bank instead of jumping it, and a unit shuffling beside its prey neither flips its side
          // nor starts and stops its legs from one frame to the next
          let f = this.footing.get(u.id);
          if (!f) this.footing.set(u.id, f = { z: ground, dir: a.walkDir(u.hx, u.hy), pace: 0, run: false });
          f.z += (ground - f.z) * Math.min(1, dt * 9);
          const p = UK.toScreen(x, y, f.z);
          if (!this.inView(p.x, p.y)) continue;
          const dog = tower.stats.attack === 'dogs', angle = Math.atan2(u.hy, u.hx), off = angle - f.dir * TAU / 8;
          if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > TAU / 16 * 1.4) f.dir = a.walkDir(u.hx, u.hy);
          f.pace += (Math.hypot(u.x - u.px, u.y - u.py) * 60 - f.pace) * Math.min(1, dt * 8);
          f.run = f.pace > (f.run ? 0.45 : 0.8);
          const dir = f.dir, show = !dog || u.bites % 2 === 0, frame = show && u.struck < 0.36 ? 7 + Math.min(2, Math.floor(u.struck / 0.12)) : f.run ? 1 + Math.floor(u.stride / (dog ? 1.6 : 1) * 6) % 6 : 0;      // every other bite, so a pack never strobes

          const sprite = a.unit(u.kind, dir, frame), kit = a.units.get(u.kind), shadow = kit.shadows.get(dir);
          if (shadow) UK.blit(g, shadow, p.x, p.y);
          list.push({ depth: x + y, unit: u, picture: sprite, kit, sx: p.x, sy: p.y });
        }
        if (look.selected === tower && tower.rally && tower.rally.road) list.push({ depth: tower.rally.x + tower.rally.y - 0.3, rally: tower.rally });
      }
      for (const f of sim.floods) if (!f.twin) list.push({ depth: f.x + f.y + 0.3, flood: f, x: f.px + (f.x - f.px) * alpha, y: f.py + (f.y - f.py) * alpha });
      g.globalAlpha = 1;
      for (const o of sim.shots) {
        if (o.delay > 0) continue;
        const x = o.px + (o.x - o.px) * alpha, y = o.py + (o.y - o.py) * alpha;
        list.push({ depth: x + y + 0.2, shot: o, x, y });
      }
      list.sort(byDepth);
      for (const it of list) {
        if (it.enemy) this.drawEnemy(g, it, dt);
        else if (it.kerb) { g.globalAlpha = this.crowd; UK.blit(g, it.kerb, it.x, it.y); g.globalAlpha = 1; }
        else if (it.sprite) this.drawProp(g, it);
        else if (it.tower) this.drawTower(g, it.tower, dt, look);
        else if (it.unit) this.drawUnit(g, it);
        else if (it.shot) this.drawShot(g, it);
        else if (it.flood) this.drawFlood(g, it);
        else if (it.rally) { const p = UK.toScreen(it.rally.x, it.rally.y, t.heightAt(it.rally.x, it.rally.y)); UK.blit(g, a.fx.rally[Math.floor(this.time * 7) & 7], p.x, p.y); }
        else this.drawGhost(g, it, sim);
      }
      this.drawBars(g);
    }

    drawProp(g, it) {
      const p = UK.toScreen(it.x, it.y, it.z);
      if (p.x < this.view.l || p.x > this.view.r || p.y < this.view.t || p.y > this.view.b) return;
      const { kind } = it.item;
      if (kind === 'banner') { UK.blit(g, this.a.bannerFrames[Math.floor(this.time * 7 + it.x * 3) & 7], p.x, p.y); return; }
      UK.blit(g, it.sprite, p.x, p.y);
      if (kind === 'mill') UK.blit(g, this.a.millwheel[Math.floor(this.time * 5) & 7], p.x, p.y);
      if (kind === 'breach') this.drawBreach(g, p);
    }
    // the hole under the arch: slow smoke rising out of it
    drawBreach(g, p) {
      for (let i = 0; i < 6; i++) {
        const f = (this.time * 0.16 + i / 6) % 1;
        g.globalAlpha = Math.sin(f * Math.PI);
        UK.blit(g, this.a.fx.smoke[Math.floor(f * 4)], p.x + Math.sin(i * 2.4 + this.time * 0.4) * 20, p.y - 6 - f * 40);
      }
      g.globalAlpha = 1;
    }

    drawTower(g, tower, dt) {
      const { a, t } = this, s = a.tower(tower.type, tower.tiers), z = t.heightAt(tower.x, tower.y), p = UK.toScreen(tower.x, tower.y, z);
      const hush = this.droop(tower, dt);
      this.drawAura(g, s, tower, p, 1 - hush);
      UK.blit(g, s.base, p.x, p.y);
      this.drawPart(g, s, tower, hush ? { x: p.x, y: p.y + Math.round(hush * 5) } : p, dt);
      if (s.front) UK.blit(g, s.front, p.x, p.y);
      if (hush) UK.drawHush(this, g, p.x, p.y - s.height * 39 - 6, hush, this.time, tower.id);
    }
    // Behind a tower, what used to glow: the ring of ticks under one that a neighbour hurries, the rays round the spire's
    // crystal, the sound of a bell. `f` is how much of it shows. All of it swells and fades; the rays move a dot at a time.
    drawAura(g, s, tower, p, f) {
      const { fx } = this.a, t = this.time;
      if (tower.rateBuff) UK.blit(g, fx.hurry[Math.floor(t * 5 + tower.id) & 7], p.x, p.y);
      if (tower.type === 'spire') {
        const y = p.y - Math.round((s.height + 0.34) * 39);
        g.globalAlpha = f; UK.blit(g, fx.halo, p.x, y); UK.blit(g, fx.rays[Math.round(2.5 + 2.5 * Math.sin(t * 1.3 + tower.id))], p.x, y); g.globalAlpha = 1;
      }
      if (tower.type === 'bell') {
        const age = tower.shotAge / 1.6, show = Math.min(1, age * 6, (1 - age) * 2.5) * f;
        if (show > 0) { g.globalAlpha = show; UK.blit(g, fx.halo, p.x, p.y - Math.round(s.height * 39) + 14); UK.blit(g, fx.toll[Math.min(9, Math.floor(age * 10))], p.x, p.y - Math.round(s.height * 39) + 14); g.globalAlpha = 1; }
      }
    }
    // How far a tower has drooped, eased both ways.
    droop(tower, dt) {
      const want = tower.silenced > 0.4 ? 1 : 0, was = this.hush.get(tower.id) || 0, f = was + UK.clamp(want - was, -dt * 1.6, dt * 1.6);
      if (f > 0.01) this.hush.set(tower.id, f); else this.hush.delete(tower.id);
      return f > 0.01 ? f : 0;
    }
    drawPart(g, s, tower, p, dt) {
      const { art } = s, n = art.frames;
      let dir = 0, frame;
      if (art.aims) {
        let aim = this.aims.get(tower.id);
        if (aim === undefined) aim = tower.aim;
        let turn = tower.aim - aim; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        aim += turn * Math.min(1, dt * 12);
        this.aims.set(tower.id, aim);
        dir = this.a.aimDir(aim);
        const long = Math.min(1.1, 0.85 / (tower.stats.rate * (1 + tower.rateBuff))), f = tower.shotAge / long;
        frame = f < 1 ? 1 + Math.min(n - 2, Math.floor(f * (n - 1))) : 0;
      } else if (art.acts) {
        const f = tower.shotAge / art.acts;
        frame = f < 1 ? 1 + Math.min(n - 2, Math.floor(f * (n - 1))) : 0;
      } else frame = Math.floor(this.time * 7 + tower.id * 3) % n;
      const bob = tower.type !== 'spire' ? 0 : Math.round(Math.sin(this.time * 1.8 + tower.id) * 2);
      UK.blit(g, this.a.part(s, dir, frame), p.x, p.y - Math.round(s.height * 39) + bob);
    }
    drawGhost(g, it, sim) {
      const s = this.a.tower(it.ghost, [0, 0, 0]), p = UK.toScreen(it.x, it.y, this.t.heightAt(it.x, it.y)), why = sim.canPlace(it.ghost, Math.floor(it.x), Math.floor(it.y));
      g.globalAlpha = why && why !== 'gold' ? 0.4 : 0.8;       // a ghost is a tower thinned by dots
      UK.blit(g, s.base, p.x, p.y); UK.blit(g, this.a.part(s, s.art.aims ? 4 : 0, 0), p.x, p.y - Math.round(s.height * 39));
      if (s.front) UK.blit(g, s.front, p.x, p.y);
      g.globalAlpha = 1;
    }

    drawUnit(g, it) { UK.blit(g, it.picture, it.sx, it.sy); }

    drawEnemy(g, it, dt) {
      const { enemy: e, sprite } = it;
      let see = it.fade;
      if (e.traits.hidden) {      // a ghost, half of it dots, until something sees it
        const was = this.ghosts.get(e), want = e.revealed > 0 ? 1 : 0.6, is = was === undefined ? want : was + UK.clamp(want - was, -dt * 1.2, dt * 2);
        this.ghosts.set(e, is); see *= is;
      }
      if (e.slip > 0) see *= 0.55;
      UK.foeUnder(g, it);
      g.globalAlpha = see;
      if (e.rising !== undefined && e.rising < 1) {       // comes up out of the water: only what is above the line is drawn
        const up = UK.clamp(e.rising, 0, 1), full = sprite.oy + 6, h = Math.round(full * UK.smooth(0, 1, up));
        if (h > 0) g.drawImage(sprite.img, sprite.x, sprite.y, sprite.w, h, (it.sx | 0) - sprite.ox, (it.sy | 0) + 6 - h, sprite.w, h);
      } else UK.blit(g, sprite, it.sx, it.sy);
      g.globalAlpha = 1;
      UK.foeOver(g, it, dt); UK.foePips(g, it, dt);
    }

    // Health: a number for bosses and hurt armored enemies, a short bar for the rest once they are below 60%. Numbers and
    // bars are set last (drawLabels), over everything.
    drawBars(g) {
      const L = this.labels;
      L.length = 0;
      for (const it of this.list) {
        const e = it.enemy, u = it.unit;
        if (u && u.hp < u.maxHp - 0.5) L.push({ x: it.sx, y: Math.round(it.sy) - it.kit.top - 2, w: u.kind === 'captain' ? 20 : 14, f: u.hp / u.maxHp });
        if (!e || e.down > 0) continue;
        const top = Math.round(it.sy) - it.kit.top, x = Math.round(it.sx);
        if (e.def.boss) L.push(e.def.layer ? { e, str: `${Math.round(e.hp)}`, x, y: top - 4 } : { e, str: `${Math.round(e.hp)}/${Math.round(e.maxHp)}`, x, y: top - 4, big: true });      // half a storm and an arm: what is left, small
        else if (e.traits.armored && e.def.size > 0.5 && e.hp < e.maxHp - 0.5) L.push({ str: `${Math.round(e.hp)}/${Math.round(e.maxHp)}`, x, y: top - 1 });
        else if (e.hp < e.maxHp * 0.6) L.push({ x, y: top - 5, w: Math.round(10 + e.def.size * 18), f: e.hp / e.maxHp });
      }
    }

    // Type and bars over the finished picture: ink on a paper halo, cut hard, never dotted. Floating words rise from where
    // something happened; the keep's Morale stands over its gate.
    drawLabels(g, sim, dt) {
      // bosses side by side: the number further back slides up until the two can be read
      const big = this.labels.filter((b) => b.e).sort((a, b) => b.y - a.y);
      big.forEach((b, i) => {
        let up = 0;
        for (let k = 0; k < i; k++) { const o = big[k], wide = ((b.big ? b.str.length * 10 : 30) + (o.big ? o.str.length * 10 : 30)) / 2, high = o.big ? 21 : 14; if (Math.abs(b.x - o.x) < wide && b.y - up > o.at - high) up = b.y - o.at + high; }
        const was = this.lifted.get(b.e), is = was === undefined ? up : was + (up - was) * Math.min(1, dt * 6);
        this.lifted.set(b.e, is); b.at = b.y - up; b.y = Math.round(b.y - is);
      });
      for (const b of this.labels) {
        if (b.str) { UK.Type.draw(g, b.str, b.x, b.y, { face: b.big ? 'display' : 'text' }); continue; }
        const x = Math.round(b.x - b.w / 2), y = Math.round(b.y), u = Math.max(1, Math.round((b.w - 2) * b.f));
        g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, b.w + 2, 6); g.fillStyle = '#000'; g.fillRect(x, y, b.w, 4); g.fillStyle = '#fff'; g.fillRect(x + 1 + u, y + 1, b.w - 2 - u, 2);
      }
      for (const x of this.fx.texts) { const p = UK.toScreen(x.x, x.y, x.z), f = x.t / x.life; UK.Type.draw(g, x.str, p.x, p.y - f * 22, { face: /Morale/.test(x.str) ? 'display' : 'text' }); }
      const k = sim.map.def.keep, p = UK.toScreen(k[0] + 3.6, k[1] + 0.6, this.t.heightAt(k[0] + 4, k[1] + 0.6) + 1.75);
      UK.Type.draw(g, `${sim.uptime}/${sim.maxUptime}`, p.x, p.y, { face: 'text' });
    }

    drawShot(g, it) {
      const { shot: o, x, y } = it, { fx } = this.a, t = this.t, from = UK.TOWER_ART[o.tower.type];
      const muzzle = t.heightAt(o.sx, o.sy) + (o.shard ? 0 : this.a.tower(o.tower.type, o.tower.tiers).height + from.muzzle);
      if (o.kind === 'run') {
        // on the road: low, quick and pointing the way it goes
        const p = UK.toScreen(x, y, t.heightAt(x, y) + 0.28), kit = o.golden ? fx.boltGold : fx[o.art], a = Math.atan2((o.vx + o.vy) * 16, (o.vx - o.vy) * 32);
        UK.blit(g, kit[((Math.round(a / TAU * 32) % 32) + 32) % 32], p.x, p.y);
        if (this.fx.rng.next() < 0.3) this.fx.add({ kind: 'bit', color: UK.css('purple', 5 + this.fx.rng.int(3)), x, y, z: t.heightAt(x, y) + 0.28, vz: 0.1, life: 0.5, w: 2 });
      } else if (o.kind === 'bolt') {
        // the sim is flat; on screen the arrow slopes from the tower down to the road
        const far = Math.hypot(x - o.sx, y - o.sy), f = Math.min(1, far / Math.max(1.2, o.s.range * 0.8)), z = muzzle + (t.heightAt(x, y) + 0.3 - muzzle) * f;
        const p = UK.toScreen(x, y, z), slope = Math.atan2((o.vx + o.vy) * 16 + (muzzle - t.heightAt(x, y) - 0.3) * 39 * 0.2 * o.s.speed / o.s.range, (o.vx - o.vy) * 32);
        g.globalAlpha = Math.min(1, far * 1.2) * UK.clamp(3 / (o.s.rate * o.s.shots), 0.45, 1);      // eases in, and fainter from fast towers: a train of arrows must not strobe
        if (o.golden) { if (this.fx.rng.next() < 0.7) this.fx.add({ kind: 'bit', color: UK.css('gold', 5 + this.fx.rng.int(3)), x, y, z, vz: 0.2, life: 0.6, w: 2 }); }
        UK.blit(g, (o.golden ? fx.boltGold : fx[o.art])[((Math.round(slope / TAU * 32) % 32) + 32) % 32], p.x, p.y); g.globalAlpha = 1;
      } else if (o.kind === 'lob') {
        const f = UK.clamp(o.t / o.flight, 0, 1), end = t.heightAt(o.ex, o.ey), far = Math.hypot(o.ex - o.sx, o.ey - o.sy), z = muzzle + (end - muzzle) * f + Math.sin(f * Math.PI) * (o.shard ? 0.5 : 0.7 + far * 0.32);
        const q = UK.toScreen(x, y, t.heightAt(x, y)), p = UK.toScreen(x, y, z), kit = o.s.burn ? fx.hotBoulder : fx.boulder;
        g.globalAlpha = 0.6; UK.blit(g, fx.spot, q.x, q.y); g.globalAlpha = 1;
        if (o.s.burn) { if (this.fx.rng.next() < 0.5) this.fx.add({ kind: 'puff', frames: o.shard ? fx.fire : fx.smoke, x, y, z, life: 0.5, size: 0 }); }
        UK.blit(g, kit[Math.floor(o.t * 12 + o.id) & 7], p.x, p.y);
      } else {
        const f = Math.min(1, o.t / 0.5), z = muzzle + (t.heightAt(x, y) + 0.4 - muzzle) * f, p = UK.toScreen(x, y, z);
        UK.blit(g, fx[o.art], p.x, p.y);
        if (this.fx.rng.next() < 0.6) this.fx.add({ kind: 'bit', color: UK.css('purple', 5 + this.fx.rng.int(3)), x, y, z, vz: 0.2, life: 0.5, w: 2 });
      }
    }

    // a tumbling front of logs and water
    drawFlood(g, it) {
      const { fx } = this.a, f = it.flood, t = this.t, near = UK.clamp((f.from - f.dist) / 0.6, 0, 1) * UK.clamp((f.dist - f.from + f.length) / 1.2, 0, 1);
      g.globalAlpha = near;
      for (let i = 0; i < 9; i++) {
        const o = (i % 3 - 1) * 0.28, back = (i / 3 | 0) * 0.34 + (i % 2) * 0.12, x = it.x - f.hy * o - f.hx * back, y = it.y + f.hx * o - f.hy * back, p = UK.toScreen(x, y, t.heightAt(x, y) + 0.06 + Math.abs(Math.sin(this.time * 5 + i * 1.7)) * 0.1);
        UK.blit(g, i % 2 ? fx.foam[3] : fx.foam[4], p.x, p.y + 2);
        UK.blit(g, fx.log[Math.floor(this.time * 6 + i * 3) & 7], p.x, p.y - 3);
      }
      g.globalAlpha = 1;
    }

    drawFx(g) {
      const fx = this.fx;
      for (const p of fx.parts) {
        const s = UK.toScreen(p.x, p.y, p.z), f = p.t / p.life;
        if (!this.inView(s.x, s.y)) continue;
        if (p.kind === 'puff') { g.globalAlpha = Math.min(1, p.t * 8, (1 - f) * 2.6); UK.blit(g, p.frames[Math.min(5, Math.floor(p.size * 0.7 + Math.sin(f * 2.8) * 1.7))], s.x, s.y); }      // swells, shrinks, and goes by dots at the last: clouds that were see-through all along would only be a grey mess
        else if (p.sprite) { g.globalAlpha = Math.min(1, p.t * 10, (1 - f) * 2); UK.blit(g, p.sprite, s.x, s.y); }
        else if (p.kind === 'coin') { g.globalAlpha = Math.min(1, (1 - f) * 3); UK.blit(g, this.a.fx.coin[Math.floor(p.t * 14) % 6], s.x, s.y); }
        else {      // a speck, ringed in the other ink so that it shows on either
          g.globalAlpha = Math.min(1, (1 - f) * 2);
          g.fillStyle = p.color === PAPER ? '#000' : '#fff'; g.fillRect((s.x | 0) - 1, (s.y | 0) - 1, p.w + 2, p.w + 2); g.fillStyle = p.color; g.fillRect(s.x | 0, s.y | 0, p.w, p.w);
        }
      }
      // a storm-lantern on its way to hush a tower, with a little smoke behind it
      for (const h of fx.hushes) {
        const f = UK.smooth(0, 1, h.t / h.life), z = h.z + (h.z2 - h.z) * f + Math.sin(f * Math.PI) * 0.8, x = h.x + (h.x2 - h.x) * f, y = h.y + (h.y2 - h.y) * f, p = UK.toScreen(x, y, z);
        g.globalAlpha = Math.min(1, h.t * 6, (h.life - h.t) * 6); UK.blit(g, this.a.fx.ash[3], p.x - 3, p.y + 2);
        for (const [v, x0, y0, w, hh] of [['#fff', -6, -5, 13, 11], ['#000', -5, -4, 11, 9], ['#fff', -4, -3, 9, 7], ['#000', -3, -2, 7, 3]]) { g.fillStyle = v; g.fillRect((p.x | 0) + x0, (p.y | 0) + y0, w, hh); }
      }
      g.globalAlpha = 1;
      g.lineWidth = 1;
      for (const c of fx.arcs) {
        const p = UK.toScreen(c.x, c.y, c.z), q = UK.toScreen(c.x2, c.y2, c.z2), m = UK.toScreen((c.x + c.x2) / 2, (c.y + c.y2) / 2, (c.z + c.z2) / 2 + c.bow);
        g.globalAlpha = 1 - c.t / c.life;
        // a crackling line set dot by dot: ink inside paper
        const n = Math.max(6, Math.round(Math.hypot(q.x - p.x, q.y - p.y))), at = (i) => { const u = i / n, k = 1 - u, j = i && i < n ? Math.round(Math.sin(i * 0.9 + c.x * 9) * 2.4) : 0; return [Math.round(k * k * p.x + 2 * k * u * m.x + u * u * q.x), Math.round(k * k * p.y + 2 * k * u * m.y + u * u * q.y) + j]; };
        g.fillStyle = '#fff'; for (let i = 0; i <= n; i++) { const [x, y] = at(i); g.fillRect(x - 2, y - 2, 5, 5); }
        g.fillStyle = '#000'; for (let i = 0; i <= n; i++) { const [x, y] = at(i); g.fillRect(x - 1, y - 1, 2, 2); }
      }
      g.globalAlpha = 1;
    }
  };

  const PAPER = UK.css('bone', 7);
  const byDepth = (a, b) => a.depth - b.depth;
})(globalThis.UK = globalThis.UK || {});
