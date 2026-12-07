// Runs the page: loads the art, keeps time, turns clicks into orders for the sim, and decides which card is up.
// URL hash: #demo lets the scripted player (src/sim/bot.js) hold the hill; #seed=7 fixes the battle's dice;
// #difficulty=easy starts there.
(function (UK) {
  'use strict';

  const params = new URLSearchParams(location.hash.slice(1).replace(/,/g, '&'));

  UK.Game = class {
    constructor() {
      this.mode = 'loading'; this.ready = false; this.speed = 1; this.difficulty = UK.DIFFICULTY[params.get('difficulty')] ? params.get('difficulty') : 'normal'; this.mapId = 'thornfield';
      this.placing = null; this.selected = null; this.hover = null; this.rally = false; this.preview = null; this.acc = 0; this.last = 0; this.bot = null;
      this.assets = new UK.Assets(); this.frames = [];
    }

    async load() {
      const bar = document.getElementById('loadBar'), text = document.getElementById('loadText');
      UK.dressPage();
      await UK.Type.install().catch(() => {});
      this.loadingKeep();
      let last = performance.now();
      for (const [f, what] of this.assets.load(UK.compileMap(this.mapId))) {
        if (performance.now() - last < 24 && f < 1) continue;
        bar.style.width = `${Math.round(f * 100)}%`; text.textContent = what;
        await new Promise((r) => setTimeout(r));
        last = performance.now();
      }
      this.view = new UK.Renderer(document.getElementById('field'), this.assets);
      this.hud = new UK.Hud(this);
      this.sim = this.newSim();
      const resize = () => this.view.resize(innerWidth, innerHeight, Math.min(3, devicePixelRatio || 1));
      addEventListener('resize', resize); resize();
      this.home();
      this.moveCamera = UK.bindInput(this);
      addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play' && !this.bot) this.pause(true); });
      document.getElementById('loading').classList.add('gone');
      this.ready = true;
      if (params.has('demo')) { this.start(true); this.bot = new UK.Bot(this.sim); } else this.toTitle();
      requestAnimationFrame((t) => { this.last = t; this.frame(t); });
    }

    // The loading card shows the keep first: it is drawn now, and kept for the hill.
    loadingKeep() {
      const k = UK.scenerySprite({ kind: 'keep', variant: 0, phase: 0 }), c = document.createElement('canvas'), g = c.getContext('2d');
      c.className = 'keep'; c.width = k.w; c.height = k.h;
      const img = new ImageData(new Uint8ClampedArray(k.data), k.w, k.h);
      UK.INK.press(img.data, k.w, k.h, 0, 0, true); g.putImageData(img, 0, 0);
      document.querySelector('#loading .scroll').prepend(c);
    }
    newSim() { return new UK.Sim({ map: this.mapId, difficulty: this.difficulty, seed: +params.get('seed') || (Date.now() & 0xffffff) }); }
    home() { const c = this.view.camera; c.x = -60; c.y = 322; c.settle(); }

    toTitle() {
      this.sim = this.newSim(); this.view.fx.clear(); this.view.aims.clear();
      this.mode = 'title'; this.placing = this.selected = this.bot = null;
      this.hud.showPlay(false); this.hud.title();
    }
    // demo: the scripted player's run, which is not counted
    start(demo = false) {
      this.sim = this.newSim(); this.view.fx.clear(); this.view.aims.clear();
      this.mode = 'play'; this.placing = this.selected = this.bot = null; this.speed = 1; this.acc = 0;
      this.hud.closeCard(); this.hud.showPlay(true);
      this.hud.notice('Raise a tower or two, then sound the horn.');
      if (!demo) UK.Scores.start();
    }
    pause(on = this.mode === 'play') {
      if (on && this.mode === 'play') { this.mode = 'paused'; this.hud.paused(); }
      else if (!on && this.mode === 'paused') { this.mode = 'play'; this.hud.closeCard(); }
    }
    cycleSpeed() { this.speed = this.speed % 3 + 1; }

    // ---- orders ----
    horn() { if (this.mode === 'play') this.sim.startWave(); }
    choose(type) {
      if (this.mode !== 'play') return;
      this.setRally(false);
      this.placing = this.placing === type ? null : type;
      if (type) this.selected = null;
      document.getElementById('field').classList.toggle('building', !!this.placing);
    }
    select(tower) { this.selected = tower; this.setRally(false); if (tower) this.choose(null); }
    // Waiting for a click on the road: where a Barracks' men should stand.
    setRally(on = !this.rally) {
      this.rally = !!on && this.mode === 'play' && !!this.selected && this.selected.stats.attack === 'men';
      document.getElementById('field').classList.toggle('building', this.rally || !!this.placing);
      if (this.rally) this.hud.notice('Click the road where the men should stand.');
    }
    click(keep) {
      const h = this.hover;
      if (!h) return;
      if (this.placing) {
        const why = this.sim.canPlace(this.placing, h.tx, h.ty);
        if (!why) { const t = this.sim.place(this.placing, h.tx, h.ty); if (!keep) { this.choose(null); this.selected = t; } } else this.hud.notice({ gold: 'Not enough gold.', road: 'That is the road.', water: 'Too wet to build.', tower: 'Something stands there already.' }[why] || 'No room to build there.');
        return;
      }
      if (this.rally && this.selected) {
        if (this.sim.setRally(this.selected.id, h.x, h.y)) this.setRally(false);
        else this.hud.notice('Too far. The men stand on a road inside the ring.');
        return;
      }
      this.selected = this.towerUnder(h);
    }
    // The tower whose picture is under the pointer, nearest to the viewer first.
    towerUnder(h) {
      const cam = this.view.camera;
      let best = null;
      for (const t of this.sim.towers) {
        const s = this.assets.tower(t.type, t.tiers), p = cam.toCss(t.x, t.y, this.assets.terrain.heightAt(t.x, t.y)), k = cam.scale / cam.dpr, dx = (h.cx - p.x) / k, dy = (h.cy - p.y) / k;
        if (Math.abs(dx) < 24 && dy < 14 && dy > -s.height * 39 - 26 && (!best || t.x + t.y > best.x + best.y)) best = t;
      }
      return best;
    }
    upgrade(path) { if (this.selected && this.mode === 'play') this.sim.upgrade(this.selected.id, path); }
    sell() { if (this.selected && this.mode === 'play' && this.sim.sell(this.selected.id)) this.selected = null; }
    aim(mode) { if (this.selected) this.sim.setTargeting(this.selected.id, mode); }
    nextAim() { if (this.selected) this.aim(UK.TARGETING[(UK.TARGETING.indexOf(this.selected.targeting) + 1) % UK.TARGETING.length]); }

    // ---- time ----
    frame(now) {
      const gap = now - this.last, dt = Math.min(0.1, gap / 1000);
      this.last = now;
      const t0 = performance.now();
      this.tick(dt);
      this.frames.push({ gap, cpu: performance.now() - t0 });
      if (this.frames.length > 1200) this.frames.shift();
      requestAnimationFrame((t) => this.frame(t));
    }
    tick(dt) {
      if (this.mode === 'play') {
        this.moveCamera(dt);
        this.acc += dt * this.speed;
        let steps = 0;
        while (this.acc >= UK.TICK && steps < 24 && this.sim.state !== 'won' && this.sim.state !== 'lost') {
          if (this.bot && this.sim.tick % 20 === 0) this.bot.act();
          this.sim.step(); this.acc -= UK.TICK; steps++;
        }
        if (steps === 24) this.acc = 0;
        this.view.fx.ambient(this.sim, dt);
      }
      for (const e of this.sim.events) this.event(e);
      this.sim.events.length = 0;
      if (this.mode !== 'paused') this.view.fx.update(dt * (this.mode === 'play' ? Math.min(this.speed, 2) : 1));
      this.assets.work(2.5, this.mode === 'play' && this.sim.state === 'wave');
      this.view.draw(this.sim, this.mode === 'play' ? this.acc / UK.TICK : 1, this.mode === 'paused' ? 0 : dt, { hover: this.hover, placing: this.placing, selected: this.selected, rally: this.rally, preview: this.preview });
      if (this.mode === 'play' || this.mode === 'paused') this.hud.update();
    }
    event(e) {
      this.view.fx.event(e, this.sim);
      if (e.type === 'wave') this.hud.notice(`Wave ${e.wave}: ${e.name}`);
      else if (e.type === 'waveEnd' && this.sim.state === 'build') this.hud.notice(`The road is clear. ${e.bonus} gold from the treasury.`);
      else if (e.type === 'won' || e.type === 'lost') {
        this.mode = 'over'; this.placing = this.selected = null; this.hud.update(); this.hud.showPlay(true);
        const run = this.bot ? null : UK.runOf(this.sim);
        this.hud.ended(e.type === 'won', run);
        if (run) UK.Scores.finish(this.sim);
        document.getElementById('dispatch').hidden = true;
      }
    }
  };

  UK.game = new UK.Game();
  UK.game.load();
})(globalThis.UK = globalThis.UK || {});
