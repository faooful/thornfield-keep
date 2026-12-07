// The battle. Fixed steps of 1/60 s, seeded randomness, no drawing and no DOM: the page, the tests and the bot all run
// this same code. Anything the screen should react to goes on `events`; whoever draws empties that list.
(function (UK) {
  'use strict';

  const DT = UK.TICK;      // what towers do beyond shooting is in powers.js
  const CELL = 2;          // side of a bucket in the spatial hash, in tiles
  const GRID = 24;         // buckets per side
  const PAD = 6;           // tiles of slack around the map

  UK.Sim = class {
    constructor({ map = 'thornfield', difficulty = 'normal', seed = 1, waves = UK.WAVES } = {}) {
      this.map = UK.compileMap(map);
      this.difficulty = difficulty;
      this.diff = UK.DIFFICULTY[difficulty];
      this.rng = new UK.Rng(seed);
      this.waves = waves;
      this.tick = 0;
      this.state = 'build';      // build, wave, won or lost
      this.wave = 0;             // how many have started
      this.gold = this.diff.gold;
      this.uptime = this.maxUptime = this.diff.uptime;
      this.pops = 0; this.leaks = 0;
      this.nextId = 1; this.routeTurn = 0;
      this.breakLeft = 0;        // seconds in which sounding the horn early still pays
      this.dark = null;          // the quarter of the map the Eclipse has put out: { qx, qy, age }
      this.arms = [];            // Kraken arms across the road
      this.later = [];           // what a trait wants done once every enemy has moved
      this.enemies = []; this.towers = []; this.shots = []; this.zones = [];
      this.floods = []; this.bursts = []; this.sinceLeak = 99; this.leaksSeen = this.waveSeen = 0;
      this.born = [];            // enemies waiting for the end of the step
      this.groups = [];          // what is still to march in this wave
      this.events = [];
      this.tiles = new Map();    // tile index -> tower
      this.cells = Array.from({ length: GRID * GRID }, () => []);
    }

    emit(type, data) { this.events.push({ type, ...data }); }

    // ---- orders ----

    cost(amount) { return Math.round(amount * this.diff.cost / 5) * 5; }

    blockAt(x, y) {
      const { W, H, buildable } = this.map;
      if (x < 0 || y < 0 || x >= W || y >= H) return 'edge';
      if (this.tiles.has(y * W + x)) return 'tower';
      return buildable[y * W + x];
    }

    canPlace(type, x, y) {
      if (this.state === 'won' || this.state === 'lost') return 'over';
      const size = UK.TOWERS[type].size;
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        const why = this.blockAt(x + i, y + j);
        if (why) return why;
      }
      return this.gold < this.cost(UK.TOWERS[type].cost) ? 'gold' : '';
    }

    place(type, x, y) {
      if (this.canPlace(type, x, y)) return null;
      const def = UK.TOWERS[type], price = this.cost(def.cost);
      this.gold -= price;
      const tower = {
        id: this.nextId++, type, tx: x, ty: y, x: x + def.size / 2, y: y + def.size / 2,
        tiers: [0, 0, 0], spent: price, targeting: 'first', cool: 0, pops: 0, damage: 0, rateBuff: 0,
        aim: Math.PI / 2, shotAge: 99, stats: null, silenced: 0, silencedFor: 0, lit: false,
      };
      tower.stats = UK.towerStats(type, tower.tiers);
      this.towers.push(tower);
      for (let j = 0; j < def.size; j++) for (let i = 0; i < def.size; i++) this.tiles.set((y + j) * this.map.W + x + i, tower);
      this.refreshAuras();
      this.emit('place', { tower });
      return tower;
    }

    tower(id) { return this.towers.find((t) => t.id === id); }

    upgradeCost(tower, path) {
      const tier = UK.TOWERS[tower.type].paths[path].tiers[tower.tiers[path]];
      return tier ? this.cost(tier.cost) : 0;
    }

    canUpgrade(tower, path) {
      if (this.state === 'won' || this.state === 'lost') return 'over';
      return UK.upgradeBlock(tower.tiers, path) || (this.gold < this.upgradeCost(tower, path) ? 'gold' : '');
    }

    upgrade(id, path) {
      const tower = this.tower(id);
      if (!tower || this.canUpgrade(tower, path)) return false;
      const price = this.upgradeCost(tower, path);
      this.gold -= price; tower.spent += price;
      tower.tiers[path]++;
      this.refreshAuras();
      this.emit('upgrade', { tower, path });
      return true;
    }

    sellValue(tower) { return Math.floor(tower.spent * UK.RULES.sellRate); }

    sell(id) {
      const i = this.towers.findIndex((t) => t.id === id);
      if (i < 0 || this.state === 'won' || this.state === 'lost') return false;
      const [tower] = this.towers.splice(i, 1);
      for (const [tile, t] of this.tiles) if (t === tower) this.tiles.delete(tile);
      this.gold += this.sellValue(tower);
      this.refreshAuras();
      this.emit('sell', { tower, gold: this.sellValue(tower) });
      return true;
    }

    setTargeting(id, mode) {
      const tower = this.tower(id);
      if (tower && UK.TARGETING.includes(mode)) tower.targeting = mode;
    }

    startWave() {
      if (this.state !== 'build' || this.wave >= this.waves.length) return false;
      const wave = this.waves[this.wave++], early = this.earlyBonus();
      this.gold += early; this.breakLeft = 0;
      this.groups = UK.waveGroups(wave, this.difficulty).map((g) => ({ ...g, left: g.n, wait: g.at }));
      this.state = 'wave';
      this.emit('wave', { wave: this.wave, name: wave.name, early });
      return true;
    }
    // What sounding the horn right now would pay.
    earlyBonus() { return this.state === 'build' && this.wave < this.waves.length ? Math.max(0, Math.ceil(this.breakLeft - 1e-6)) * UK.RULES.earlyCallBonus : 0; }

    // ---- enemies ----

    health(wave, boss) { return UK.healthAt(this.difficulty, wave, boss); }

    spawn(type, { route, dist = 0, traits, lane, wave = this.wave } = {}) {
      const def = UK.ENEMIES[type], hp = def.hp * this.health(wave, def.boss);
      const e = {
        id: this.nextId++, type, def, route, dist, wave, x: 0, y: 0, px: 0, py: 0, hx: 0, hy: 0,
        hp, maxHp: hp, shield: 0, shieldFull: 0, down: 0, downFor: 0, fell: '', risen: false, free: null, from: null,
        lane: lane === undefined ? this.rng.range(-1, 1) * UK.RULES.crowd : lane, laneAt: 0,
        traits: traits ? { ...def.traits, ...traits } : def.traits,
        slow: 0, slowTime: 0, stun: 0, burn: 0, burnTime: 0, mark: 0, markTime: 0, sundered: 0, cursed: 0, revealed: 0,
        auraSlow: 0, sinceHit: 99, age: 0, knock: 0, scatter: 0, dead: false, burnBy: null,
        grip: 0, gripTime: 0, primed: 0, hpWas: 0, bonus: 0, crash: 0, crashTime: 0, crashBy: null, pattern: 0, patternTime: 0,   // src/sim/powers.js
      };
      e.laneAt = e.lane;
      for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.init) t.init(e, e.traits[k], this); }
      this.locate(e);
      e.px = e.x; e.py = e.y;
      this.born.push(e);
      return e;
    }

    locate(e) {
      if (e.free) { e.x = e.free.x; e.y = e.free.y; return; }      // in the water, not on a road
      const p = this.map.at(e.route, e.dist, scratch);
      e.x = p.x - p.hy * e.laneAt; e.y = p.y + p.hx * e.laneAt;
      e.hx = p.hx; e.hy = p.hy;
      if (e.from) { const f = UK.smooth(0, e.from.time, e.age); e.x = UK.lerp(e.from.x, e.x, f); e.y = UK.lerp(e.from.y, e.y, f); if (f >= 1) e.from = null; }
    }
    // Starts where `at` is and eases over to its own place on the road.
    glide(e, at, time) { e.from = { x: at.x, y: at.y, time }; this.locate(e); e.px = e.x; e.py = e.y; }

    // Down on the ground: nothing can touch it, and the trait that felled it decides what happens next.
    fall(e, trait, seconds, tower) {
      e.down = e.downFor = seconds; e.fell = trait; e.downBy = tower || null; e.hp = 0; e.shield = 0;
      e.slow = e.slowTime = e.stun = e.burn = e.burnTime = e.mark = e.markTime = e.sundered = e.cursed = e.knock = 0;
      this.emit('fall', { x: e.x, y: e.y, enemy: e });
    }
    rise(e, share) {
      e.down = 0; e.risen = true; e.hp = e.maxHp * share; e.sinceHit = 0;
      this.emit('rise', { x: e.x, y: e.y, enemy: e });
    }

    targetable(e, tower) {
      if (e.dead || e.down > 0) return false;
      for (const k in e.traits) {
        const t = UK.TRAITS[k];
        if (t.targetable && !t.targetable(e, e.traits[k], tower)) return false;
      }
      return true;
    }

    // Every enemy within r of a point. Calls fn(e, squared distance); the buckets keep this cheap with hundreds about.
    near(x, y, r, fn) {
      const x0 = cell(x - r), x1 = cell(x + r), y0 = cell(y - r), y1 = cell(y + r);
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.cells[cy * GRID + cx];
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (e.dead || e.down > 0) continue;
          const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
          if (d <= (r + e.def.size * 0.5) * (r + e.def.size * 0.5)) fn(e, d);
        }
      }
    }

    // Damage and effects from one blow. `s` is the stats of whoever dealt it, `tower` gets the credit.
    hit(e, dmg, dtype, s, tower) {
      if (e.dead || e.down > 0) return 0;
      const { boss } = e.def;
      let amount = dmg * (e.markTime > 0 ? 1 + e.mark : 1);
      const blow = { dmg: amount, dtype };
      for (const k in e.traits) {
        const t = UK.TRAITS[k];
        if (t.damage) amount *= this.weaken(e, t.damage(e, e.traits[k], blow));
      }
      if (this.arms.length && !boss && this.sheltered(e)) amount *= 0.5;
      if (e.shield > 0) { const took = Math.min(e.shield, amount); e.shield -= took; amount -= took; }
      const blocked = amount < blow.dmg * 0.3;
      amount = Math.min(amount * this.worn(e), e.hp);
      e.hp -= amount; if (dmg > 0) e.sinceHit = 0;
      if (tower) tower.damage += amount;
      if (s) {
        const slow = boss ? s.slow / 2 : s.slow;
        if (slow && slow >= e.slow) { e.slow = slow; e.slowTime = Math.max(e.slowTime, s.slowTime); }
        if (s.stun && !boss) e.stun = Math.max(e.stun, s.stun);
        if (s.burn && s.burn >= e.burn) { e.burn = s.burn; e.burnTime = s.burnTime; e.burnBy = tower; }
        if (s.mark && s.mark >= e.mark) { e.mark = s.mark; e.markTime = s.markTime; }
        if (s.sunder) e.sundered = Math.max(e.sundered, s.sunder);
        if (s.curse) e.cursed = Math.max(e.cursed, s.curse);
        if (s.knock && !boss) e.knock = Math.max(e.knock, s.knock / (1 + e.def.size));
        if (s.execute && !boss && e.hp > 0 && e.hp < e.maxHp * s.execute) e.hp = 0;
      }
      if (dmg > 0) this.emit('hit', { x: e.x, y: e.y, enemy: e, blocked, dtype });
      if (e.hp <= 1e-6) this.pop(e, tower);
      return amount;
    }

    pop(e, tower) {
      for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.popped && t.popped(e, e.traits[k], this, tower)) return; }
      e.dead = true; e.hp = 0;
      this.pops++; this.gold += e.def.gold + this.powersAtPop(e);
      if (tower) tower.pops++;
      this.emit('pop', { x: e.x, y: e.y, enemy: e, gold: e.def.gold });
      for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.gone) t.gone(e, e.traits[k], this); }
      let list = e.def.pops;
      for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.children) list = t.children(e, e.traits[k], list); }
      let n = 0;
      for (const [type, count] of list) for (let i = 0; i < count; i++, n++) {
        const dist = Math.max(0, e.dist - n * 0.28 + (e.scatter ? this.rng.range(-0.5, 0.3) * e.scatter : 0));
        const child = this.spawn(type, { route: e.route, dist, wave: e.wave });
        child.laneAt = e.laneAt;    // starts where its parent stood and drifts to its own lane
        child.revealed = e.revealed; child.slow = e.slow; child.slowTime = e.slowTime * 0.5;
        this.locate(child);
        child.px = child.x; child.py = child.y;
      }
    }

    leak(e) {
      e.dead = true;
      for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.gone) t.gone(e, e.traits[k], this); }
      this.leaks++;
      this.lose(e.def.boss ? this.uptime : UK.leakCost(e.type), e);
    }
    lose(cost, e) {
      this.uptime = Math.max(0, this.uptime - cost);
      this.emit('leak', { x: e.x, y: e.y, enemy: e, cost });
      if (this.uptime <= 0 && this.state !== 'lost') { this.state = 'lost'; this.emit('lost', {}); }
    }

    // ---- what bosses do to the field ----

    darken(x, y, e) {
      const { W, H } = this.map, qx = x < W / 2 ? 0 : 1, qy = y < H / 2 ? 0 : 1;
      this.dark = { qx, qy, age: 0 };
      for (const t of this.towers) t.lit = false;
      this.emit('dark', { x, y, enemy: e });
    }
    // A bell rings: the towers it reaches can see again until the next darkening.
    toll(x, y, r) { for (const t of this.towers) if (Math.hypot(t.x - x, t.y - y) <= r) t.lit = true; }
    darkAt(t) { const d = this.dark; return !!d && !t.lit && (t.x < this.map.W / 2 ? 0 : 1) === d.qx && (t.y < this.map.H / 2 ? 0 : 1) === d.qy; }
    rangeOf(t) { return t.stats.range * (this.darkAt(t) ? 0.7 : 1); }
    // Behind a Kraken's arm, on the road it lies across.
    sheltered(e) {
      for (const a of this.arms) if (!a.dead && a.route === e.route && e.dist > a.dist - 2.2 && e.dist < a.dist + 0.1) return true;
      return false;
    }

    // ---- one tick ----

    step() {
      if (this.state === 'won' || this.state === 'lost') return;
      this.tick++;
      if (this.breakLeft > 0 && this.state === 'build') this.breakLeft -= DT;
      if (this.dark) this.dark.age += DT;
      this.stepSpawns();
      this.stepEnemies();
      this.stepTowers();
      this.stepShots();
      this.stepZones();
      this.stepPowers(DT);
      if (this.enemies.some(isDead)) this.enemies = this.enemies.filter(isAlive);
      if (this.born.length) {
        for (const e of this.born) if (!e.dead) this.enemies.push(e);
        this.born.length = 0;
      }
      if (this.state === 'wave' && !this.groups.length && !this.enemies.length) this.endWave();
    }

    endWave() {
      const bonus = UK.RULES.waveBonus(this.wave);
      this.gold += bonus;
      this.powersAtWaveEnd();
      this.state = this.wave >= this.waves.length ? 'won' : 'build';
      this.breakLeft = UK.RULES.breakSeconds; this.dark = null; this.arms.length = 0;
      this.shots = [];
      this.emit('waveEnd', { wave: this.wave, bonus });
      if (this.state === 'won') this.emit('won', {});
    }

    stepSpawns() {
      if (!this.groups.length) return;
      for (const g of this.groups) {
        g.wait -= DT;
        while (g.left > 0 && g.wait <= 0) {
          let route = g.route;
          if (route === undefined) {
            route = this.routeTurn++ % this.map.routes.length;
            if (this.arms.some((a) => a.route === route)) route = (route + 1) % this.map.routes.length;     // the other road, if there is one
          }
          const pack = g.pack || 1;
          let last = null;
          for (let i = 0; i < pack && g.left > 0; i++) {
            const e = this.spawn(g.type, { route, traits: g.traits, ...(pack > 1 ? { lane: (i / (pack - 1) - 0.5) * 1.6 * UK.RULES.crowd } : {}) });
            if (last && e.traits.twin) { e.twin = last; last.twin = e; e.other = true; }
            last = e; g.left--;
          }
          g.wait += g.gap;
        }
      }
      this.groups = this.groups.filter((g) => g.left > 0);
    }

    stepEnemies() {
      for (const c of this.cells) c.length = 0;
      const { speed } = this.diff;
      this.arms.length = 0;
      for (const e of this.enemies) if (e.type === 'tentacle' && !e.dead) this.arms.push(e);
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (e.down > 0) { e.px = e.x; e.py = e.y; e.age += DT; e.down -= DT; UK.TRAITS[e.fell].lie(e, e.traits[e.fell], this); if (e.down > 0 || e.dead) continue; }
        e.px = e.x; e.py = e.y; e.age += DT; e.sinceHit += DT;
        e.gripTime -= DT; e.primed -= DT; e.crashTime -= DT; e.patternTime -= DT;
        e.slowTime -= DT; e.stun -= DT; e.burnTime -= DT; e.markTime -= DT; e.sundered -= DT; e.cursed -= DT; e.revealed -= DT;
        if (e.slowTime <= 0) e.slow = 0;
        if (e.markTime <= 0) e.mark = 0;
        if (e.burnTime > 0) {
          e.burnTick = (e.burnTick || 0) + DT;
          if (e.burnTick >= 0.25) { e.burnTick -= 0.25; this.hit(e, e.burn * 0.25, 'fire', null, e.burnBy); }
        } else e.burn = 0;
        e.hpWas = e.hp;
        for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.update) t.update(e, e.traits[k], this, DT); }
        if (e.dead) continue;
        let v = e.def.speed * speed * (1 - Math.max(e.slow, e.def.boss ? e.auraSlow / 2 : e.auraSlow));
        if (e.free) v = 0;
        else if (this.arms.length && !e.def.boss && this.sheltered(e)) v *= 0.35;
        for (const k in e.traits) { const t = UK.TRAITS[k]; if (t.speed) v *= t.speed(e, e.traits[k]); }
        v *= this.grip(e, DT);
        if (e.stun > 0) v = 0;
        e.pace = v;
        if (e.knock > 0) {                       // pushed back smoothly, never teleported
          const back = Math.min(e.knock, 5 * DT);
          e.knock -= back; e.dist = Math.max(0, e.dist - back);
        } else e.dist += v * DT;
        e.laneAt += UK.clamp(e.lane - e.laneAt, -0.5 * DT, 0.5 * DT);
        e.auraSlow = 0;
        if (e.dist >= this.map.routes[e.route].length) { this.leak(e); if (this.state === 'lost') return; continue; }
        this.locate(e);
        this.cells[cell(e.y) * GRID + cell(e.x)].push(e);
      }
      if (this.later.length) { for (const fn of this.later) fn(); this.later.length = 0; }
    }

    // Every tower's numbers, with what its neighbours lend it.
    refreshAuras() {
      const lent = (t, stat) => {
        let best = 0;
        for (const o of this.towers) if (o !== t && o.stats[stat] && Math.hypot(o.x - t.x, o.y - t.y) <= o.stats.range) best = Math.max(best, +o.stats[stat]);
        return best;
      };
      for (const t of this.towers) t.stats = UK.towerStats(t.type, t.tiers);
      for (const t of this.towers) if (!['toll', 'mill'].includes(t.stats.attack)) { t.rangeBuff = lent(t, 'auraRange'); t.stats.range += t.rangeBuff; }
      for (const t of this.towers) {
        t.rateBuff = lent(t, 'auraRate');
        t.earned = t.earned || 0; t.volley = t.volley || 0;
        if (lent(t, 'auraDetect')) t.stats.detect = true;
        const power = UK.POWERS[t.stats.attack];
        if (power && power.refit) power.refit(this, t);
      }
    }

    pickTargets(tower, n) {
      const s = tower.stats, found = pool;
      found.length = 0;
      this.near(tower.x, tower.y, this.rangeOf(tower), (e, d) => {
        if (d < s.minRange * s.minRange || !this.targetable(e, tower)) return;
        found.push(e);
      });
      if (!found.length) return found;
      const left = (e) => e.dist - this.map.routes[e.route].length;     // how close to the keep, whichever road it took
      const by = {
        first: (a, b) => left(b) - left(a) || a.id - b.id,
        last: (a, b) => left(a) - left(b) || a.id - b.id,
        strong: (a, b) => b.maxHp - a.maxHp || left(b) - left(a) || a.id - b.id,
        close: (a, b) => dist2(a, tower) - dist2(b, tower) || a.id - b.id,
      }[tower.targeting];
      found.sort(by);
      if (found.length > n) found.length = n;
      return found;
    }

    stepTowers() {
      for (const t of this.towers) {
        const s = t.stats;
        t.shotAge += DT;
        if (t.silenced > 0) { t.silenced -= DT; continue; }
        if (s.reveal || s.auraSlow) this.near(t.x, t.y, s.range, (e) => {
          if (s.reveal) e.revealed = 0.3;
          if (s.auraSlow) e.auraSlow = Math.max(e.auraSlow, s.auraSlow);
        });
        const power = UK.POWERS[s.attack];
        if (power) { power.step(this, t, DT); continue; }
        t.cool -= DT * this.haste(t);
        if (t.cool > 0 && !s.turn) continue;
        const targets = this.pickTargets(t, s.shots);
        if (!targets.length) { t.cool = Math.max(0, t.cool); continue; }
        if (s.turn && !this.turnTo(t, targets[0], DT)) { t.cool = Math.max(0, t.cool); continue; }
        t.cool += 1 / s.rate;
        if (t.cool < 0) t.cool = 0;
        t.aim = Math.atan2(targets[0].y - t.y, targets[0].x - t.x);
        t.shotAge = 0;
        this.emit('fire', { tower: t });
        // a lob throws all its stones even at one enemy; arrows need an enemy each
        const count = s.attack === 'lob' ? s.shots : targets.length;
        for (let i = 0; i < count; i++) this.fire(t, targets[i % targets.length], i);
      }
    }

    fire(t, e, i) {
      const s = t.stats, d = Math.hypot(e.x - t.x, e.y - t.y);
      const shot = { id: this.nextId++, kind: s.attack, art: s.art, tower: t, s, x: t.x, y: t.y, px: t.x, py: t.y, sx: t.x, sy: t.y, t: 0, life: 0, pierce: s.pierce, seen: null, dead: false, dmg: s.dmg, z: 0 };
      const aim = this.lead(e, d / s.speed);
      if (s.attack === 'bolt') {
        const a = Math.atan2(aim.y - t.y, aim.x - t.x);
        shot.vx = Math.cos(a) * s.speed; shot.vy = Math.sin(a) * s.speed;
        shot.life = (s.range + s.overfly) / s.speed; shot.seen = new Set();
        this.dress(shot, e, aim, d);
      } else if (s.attack === 'lob') {
        const spread = i ? 0.8 : 0;
        shot.ex = aim.x + this.rng.range(-spread, spread); shot.ey = aim.y + this.rng.range(-spread, spread);
        shot.flight = Math.max(0.45, d / s.speed);
        shot.delay = i * 0.12;
      } else {
        shot.target = e; shot.life = 4;
        const a = t.aim + this.rng.range(-0.5, 0.5);
        shot.vx = Math.cos(a) * s.speed * 0.5; shot.vy = Math.sin(a) * s.speed * 0.5;
      }
      this.shots.push(shot);
    }

    // Where an enemy will be after `time`, if nothing changes.
    lead(e, time) {
      if (e.free) return { x: e.x, y: e.y };
      const p = this.map.at(e.route, e.dist + (e.pace || 0) * time, scratch2);
      return { x: p.x - p.hy * e.laneAt, y: p.y + p.hx * e.laneAt };
    }

    blast(x, y, r, dmg, shot) {
      const { s, tower } = shot;
      const struck = [];
      this.near(x, y, r, (e) => struck.push(e));
      struck.sort(byId);
      for (const e of struck) this.hit(e, dmg, s.dtype, s, tower);
    }

    stepShots() {
      const shots = this.shots;
      for (let i = 0; i < shots.length; i++) {
        const o = shots[i], s = o.s;
        o.px = o.x; o.py = o.y;
        if (o.delay > 0) { o.delay -= DT; continue; }
        o.t += DT;
        if (o.kind === 'bolt') {
          o.x += o.vx * DT; o.y += o.vy * DT;
          let best = null, bestD = Infinity;
          do {
            best = null; bestD = Infinity;
            this.near(o.x, o.y, 0.14 + o.width, (e, d) => { if (!o.seen.has(e.id) && (d < bestD || (d === bestD && e.id < best.id))) { best = e; bestD = d; } });
            if (best) this.strike(o, best);
          } while (best && o.pierce > 0);
          if (o.pierce <= 0 || o.t > o.life) o.dead = true;
          if (o.run && o.t >= o.run.after) this.joinRoad(o);
        } else if (o.kind === 'run') {
          this.runRoad(o, DT);
        } else if (o.kind === 'lob') {
          const t = Math.min(1, o.t / o.flight);
          o.x = o.sx + (o.ex - o.sx) * t; o.y = o.sy + (o.ey - o.sy) * t;
          if (t >= 1) this.land(o);
        } else this.seek(o);
      }
      if (shots.some(isDead)) this.shots = shots.filter(isAlive);
    }

    land(o) {
      const s = o.s;
      o.dead = true;
      this.emit('boom', { x: o.x, y: o.y, r: o.splash || s.splash, shard: !!o.shard, burn: s.burn > 0 });
      this.blast(o.x, o.y, o.splash || s.splash, o.dmg, o);
      if (o.shard) return;
      if (s.zone) this.zones.push({ id: this.nextId++, x: o.x, y: o.y, r: s.splash, dps: s.zone, time: s.zoneTime, full: s.zoneTime, tick: 0, tower: o.tower });
      for (let k = 0; k < s.shards; k++) {
        const a = (k / s.shards) * Math.PI * 2 + this.rng.range(-0.3, 0.3), r = this.rng.range(0.8, 1.2);
        this.shots.push({
          ...o, id: this.nextId++, dead: false, shard: true, t: 0, sx: o.x, sy: o.y, px: o.x, py: o.y,
          ex: o.x + Math.cos(a) * r, ey: o.y + Math.sin(a) * r, flight: 0.4, splash: s.splash * 0.6, dmg: s.dmg * s.shardShare,
        });
      }
    }

    seek(o) {
      const s = o.s;
      if (!o.target || o.target.dead || o.target.down > 0) {
        // its mark is gone: take the nearest one this tower may aim at, or fade out
        let best = null, bestD = Infinity;
        this.near(o.x, o.y, 2.5, (e, d) => { if (this.targetable(e, o.tower) && (d < bestD || (d === bestD && e.id < best.id))) { best = e; bestD = d; } });
        o.target = best;
        if (!best) { o.dead = true; this.emit('fizzle', { x: o.x, y: o.y }); return; }
      }
      const e = o.target, dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || 1;
      const turn = Math.min(1, DT * (6 + o.t * 14));
      o.vx += (dx / d * s.speed - o.vx) * turn; o.vy += (dy / d * s.speed - o.vy) * turn;
      o.x += o.vx * DT; o.y += o.vy * DT;
      if (d < 0.3 + e.def.size * 0.4) {
        o.dead = true;
        this.emit('burst', { x: e.x, y: e.y, r: s.splash });
        if (s.splash) this.blast(o.x, o.y, s.splash, o.dmg, o);
        else this.hit(e, o.dmg, s.dtype, s, o.tower);
        if (s.chain) this.chain(e, o);
      } else if (o.t > o.life) o.dead = true;
    }

    chain(from, o) {
      const s = o.s, seen = new Set([from.id]);
      let at = from, dmg = o.dmg;
      for (let i = 0; i < s.chain; i++) {
        let best = null, bestD = Infinity;
        this.near(at.x, at.y, 1.7, (e, d) => {
          if (!seen.has(e.id) && this.targetable(e, o.tower) && (d < bestD || (d === bestD && e.id < best.id))) { best = e; bestD = d; }
        });
        if (!best) return;
        dmg *= 0.8; seen.add(best.id);
        this.emit('chain', { x: at.x, y: at.y, x2: best.x, y2: best.y });
        this.hit(best, dmg, s.dtype, s, o.tower);
        at = best;
      }
    }

    stepZones() {
      for (const z of this.zones) {
        z.time -= DT; z.tick += DT;
        if (z.tick < 0.25) continue;
        z.tick -= 0.25;
        const struck = [];
        this.near(z.x, z.y, z.r, (e) => struck.push(e));
        struck.sort(byId);
        for (const e of struck) this.hit(e, z.dps * 0.25, 'fire', null, z.tower);
      }
      if (this.zones.length) this.zones = this.zones.filter((z) => z.time > 0);
    }

    // A number that stands for the whole battle: equal only if two runs went exactly the same way.
    hash() {
      let h = 2166136261;
      const add = (v) => { h = Math.imul(h ^ Math.round(v * 1000), 16777619) >>> 0; };
      [this.tick, this.gold, this.uptime, this.wave, this.pops, this.leaks, this.rng.s, this.nextId].forEach(add);
      for (const e of this.enemies) { add(e.id); add(e.dist); add(e.hp); }
      for (const t of this.towers) { add(t.id); add(t.damage); add(t.cool); }
      for (const t of this.towers) for (const u of t.units || []) { add(u.x); add(u.y); }
      for (const o of this.shots) { add(o.x); add(o.y); }
      return h;
    }
  };

  const scratch = {}, scratch2 = {}, pool = [];
  const cell = (v) => UK.clamp(Math.floor((v + PAD) / CELL), 0, GRID - 1);
  const isDead = (o) => o.dead, isAlive = (o) => !o.dead;
  const byId = (a, b) => a.id - b.id;
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
})(globalThis.UK = globalThis.UK || {});
