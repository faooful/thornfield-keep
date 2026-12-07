// The page around the field: pennants, the build ledger, the charter of the chosen tower, the dispatch of the next wave and
// the full-screen cards. Everything written into the page goes in as text nodes.
(function (UK) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, ...kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const k of kids) if (k !== null && k !== undefined) n.append(k);
    return n;
  };
  const button = (cls, label, fn) => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
  // what the printed note over a thing says (Hud.tips): a head, and a line or two. A screen reader gets the same words.
  const tip = (n, head, say) => { n.dataset.tip = head; n.dataset.say = say || ''; if (say && n.tagName === 'BUTTON') n.setAttribute('aria-description', say); return n; };
  const num = (v) => (Math.round(v * 100) / 100).toString();
  // what the dispatch says of a trait; the first of an enemy's that is here is the one it has room for
  const TRAIT_WORDS = { boss: 'boss', hidden: 'hidden', armored: 'armored', regen: 'regrows', fast: 'fast', revives: 'gets up', twin: 'in pairs', blinks: 'slips', shields: 'shields', interest: 'accrues', splitting: 'splits' };

  // What a wave brings, one row for each kind that looks different: { key, def, count, words }.
  UK.marching = (wave, difficulty) => {
    const rows = new Map();
    for (const g of UK.waveGroups(wave, difficulty)) {
      const def = UK.ENEMIES[g.type], art = UK.ENEMY_ART[g.type], given = Object.keys(g.traits || {}).filter((k) => !def.traits[k]), mark = (art.marks || []).find((m) => given.includes(m)), id = `${g.type}:${given.join()}`;
      const r = rows.get(id) || { key: mark ? `${g.type}:${mark}` : g.type, def, n: 0, words: [] };
      r.n += g.n; r.count = g.pack ? `${r.n / g.pack} pairs` : `${r.n}`;
      const all = [...given, ...Object.keys(def.traits)];
      r.words = [...given.map((k) => TRAIT_WORDS[k]), ...Object.keys(TRAIT_WORDS).filter((k) => all.includes(k) && !given.includes(k)).map((k) => TRAIT_WORDS[k])].filter(Boolean);
      rows.set(id, r);
    }
    return [...rows.values()];
  };

  // The page's printed matter, drawn here and handed to CSS: the dot patterns (--dots-N: N sixteenths of ink on paper,
  // the same Bayer matrix as the field), the diamond of a price or a tier, and a dotted rule.
  UK.dressPage = () => {
    const { INK } = UK, root = document.documentElement.style, hex = INK.hex;
    const image = (w, h, paint) => {
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = paint(x, y); if (v) { g.fillStyle = hex(v === 'ink' ? INK.ink : INK.paper); g.fillRect(x, y, 1, 1); } }
      return `url(${c.toDataURL()})`;
    };
    for (const n of [1, 2, 4, 8, 12]) root.setProperty(`--dots-${n}`, image(4, 4, (x, y) => (INK.B4[y * 4 + x] < n ? 'ink' : 'paper')));
    const d = (x, y) => Math.abs(x - 4) + Math.abs(y - 4);
    root.setProperty('--diamond', image(9, 9, (x, y) => d(x, y) <= 4 && 'ink'));
    root.setProperty('--diamond-paper', image(9, 9, (x, y) => d(x, y) <= 4 && 'paper'));
    root.setProperty('--seal-open', image(9, 9, (x, y) => d(x, y) === 4 && 'ink'));
    root.setProperty('--seal-next', image(9, 9, (x, y) => (d(x, y) === 4 || (d(x, y) < 4 && (x + y) % 2 === 0)) && 'ink'));
    root.setProperty('--seal-locked', image(9, 9, (x, y) => d(x, y) === 4 && (x + y) % 2 === 0 && 'ink'));
    root.setProperty('--rule', image(4, 2, (x) => x < 2 && 'ink'));
    root.setProperty('--dash-h', image(6, 1, (x) => x < 4 && 'ink')); root.setProperty('--dash-v', image(1, 6, (x, y) => y < 4 && 'ink'));      // a CSS dashed border is drawn with grey ends
  };
  // As in style.css: where the ledger is a strip along the foot.
  const SMALL = '(max-width: 720px), (max-height: 600px)';
  // A picture for the page: its tones pressed to ink and paper; what is clear stays clear.
  const press = (canvas) => { const g = canvas.getContext('2d'), d = g.getImageData(0, 0, canvas.width, canvas.height); UK.INK.press(d.data, canvas.width, canvas.height, 0, 0, true); g.putImageData(d, 0, 0); };

  UK.Hud = class {
    constructor(game) {
      this.game = game; this.shown = {};
      this.buildCards();
      $('horn').addEventListener('click', () => game.horn());
      $('pause').addEventListener('click', () => game.pause());
      $('speed').addEventListener('click', () => game.cycleSpeed());
      $('zoomIn').addEventListener('click', () => game.view.camera.zoom(1));
      $('zoomOut').addEventListener('click', () => game.view.camera.zoom(-1));
      this.tips();
      const small = matchMedia(SMALL);
      small.addEventListener('change', () => this.icons(small.matches));
      const fit = () => this.fit();
      addEventListener('resize', fit); fit();
    }

    // How big a dot of the page is: a whole number of screen pixels, as large as leaves a page of 1280 x 720 dots. A window
    // with less room keeps one CSS pixel a dot (style.css, --dot).
    fit() {
      const r = devicePixelRatio || 1, k = Math.floor(Math.min(innerWidth * r / 1280, innerHeight * r / 720)), dot = Math.max(1, k / r), root = document.documentElement;
      this.dot = dot; root.style.setProperty('--dot', dot); root.classList.toggle('snug', innerWidth / dot < 1300);
      this.untip();
    }

    // Printed notes: whatever in the page carries data-tip shows its card beside it while the pointer rests on it or the
    // keyboard is at it.
    tips() {
      const at = (e) => { const n = e.target.closest && e.target.closest('[data-tip]'); if (n) this.tip(n); else this.untip(); };
      document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') at(e); });
      document.addEventListener('pointerdown', () => this.untip());
      document.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) at(e); });
      document.addEventListener('focusout', () => this.untip());
      document.documentElement.addEventListener('pointerleave', () => this.untip());
    }
    tip(n) {
      const box = $('tip'), d = this.dot, gap = 9, r = n.getBoundingClientRect(), W = innerWidth / d, H = innerHeight / d, a = { l: r.left / d, t: r.top / d, r: r.right / d, b: r.bottom / d };
      $('tipHead').textContent = n.dataset.tip; $('tipSay').textContent = n.dataset.say || ''; $('tipSay').hidden = !n.dataset.say;
      box.hidden = false; box.style.left = box.style.top = '0px'; this.tipped = n;
      const w = box.offsetWidth, h = box.offsetHeight, side = n.closest('#ledger') ? 'right' : n.closest('#charter') ? 'left' : n.closest('#dispatch') ? 'above' : 'below';
      let x = side === 'right' ? a.r + gap : side === 'left' ? $('charter').getBoundingClientRect().left / d - w - gap : a.l, y = side === 'above' ? a.t - h - gap : side === 'below' ? a.b + gap : a.t;
      if (side === 'right' && x + w > W - 4) { x = a.l; y = a.t - h - gap; }
      box.style.left = `${Math.round(Math.max(4, Math.min(x, W - w - 8)))}px`; box.style.top = `${Math.round(Math.max(4, Math.min(y, H - h - 8)))}px`;
    }
    untip() { if (this.tipped) { this.tipped = null; $('tip').hidden = true; } }

    // A picture of a tower at one dot a pixel, standing at the foot of its frame (its top may be cut off), then pressed.
    portrait(canvas, type, tiers, w, h) {
      const { assets } = this.game, s = assets.tower(type, tiers), part = assets.part(s, s.art.aims ? 4 : 0, 0), lift = Math.round(s.height * 39), tall = Math.max(s.base.oy, part.oy + lift) + s.base.h - s.base.oy;
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext('2d'), y = tall > h ? Math.max(s.base.oy, part.oy + lift) : h - (s.base.h - s.base.oy);
      g.setTransform(1, 0, 0, 1, w >> 1, y); UK.blit(g, s.base, 0, 0); UK.blit(g, part, 0, -lift); if (s.front) UK.blit(g, s.front, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
      press(canvas);
    }
    // The same for the build menu: all of the tower, drawn to the size of the card, in the middle of it.
    icon(canvas, type, w, h, least) {
      const s = this.game.assets.icon(type, w, h, least), g = canvas.getContext('2d', { willReadFrequently: true }), c = document.createElement('canvas');
      canvas.width = w; canvas.height = h; c.width = s.w; c.height = s.h;
      c.getContext('2d').putImageData(new ImageData(s.data, s.w, s.h), 0, 0);
      g.drawImage(c, Math.round((w - s.w) / 2), s.h - 8 > h ? -3 : Math.round((h - s.h) / 2));
      press(canvas);
    }
    foe(canvas, key, size = 46) {
      const { assets } = this.game, s = assets.foe(assets.kit(key), 1, 0, true), w = canvas.width = size, h = canvas.height = size, g = canvas.getContext('2d'), k = Math.min(1, h / s.h, (w + 8) / s.w);
      g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = 'high';
      g.drawImage(s.img, s.x, s.y, s.w, s.h, Math.round((w - s.w * k) / 2), Math.round(h - s.h * k), Math.round(s.w * k), Math.round(s.h * k));
      press(canvas);
    }

    buildCards() {
      this.cards = {};
      for (const type in UK.TOWERS) {
        const def = UK.TOWERS[type], c = el('canvas'), price = el('span', 'price coin'), b = button('card', c, () => this.game.choose(type));
        b.append(el('span', '', el('b', '', def.name), price), el('kbd', '', def.key));
        tip(b, def.name, def.blurb);
        const say = () => this.hint(`${def.name}. ${def.blurb}`);      // a small screen has no room for names on the cards
        b.addEventListener('pointerenter', say); b.addEventListener('focus', say);
        this.cards[type] = { b, c, price };
        $('cards').append(b);
      }
      this.icons(matchMedia(SMALL).matches);
      this.hint('Choose a tower, then tap open ground beside the road.');
    }
    // Pictures are drawn at the size they are shown, never scaled: whole dots.
    icons(small) { for (const type in this.cards) this.icon(this.cards[type].c, type, ...(small ? [36, 46, 0.5] : [66, 66])); }
    hint(text) { $('hint').textContent = text; }
    set(id, text) { if (this.shown[id] !== text) { this.shown[id] = text; $(id).textContent = text; } }

    // Every frame: only what changed touches the page.
    update() {
      const { game } = this, { sim } = game;
      this.set('gold', String(sim.gold)); this.set('uptime', String(sim.uptime)); this.set('wave', `${sim.wave} / ${sim.waves.length}`);
      this.set('speedText', `${game.speed}×`);
      const low = sim.uptime <= sim.maxUptime * 0.3;
      if (this.shown.low !== low) { this.shown.low = low; $('uptime').parentNode.classList.toggle('low', low); }
      for (const type in this.cards) {
        const { b, price } = this.cards[type], cost = sim.cost(UK.TOWERS[type].cost), poor = sim.gold < cost, on = game.placing === type, key = `${cost}${poor}${on}`;
        if (this.shown[type] === key) continue;
        this.shown[type] = key;
        price.textContent = String(cost); b.classList.toggle('poor', poor); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      }
      const t = game.selected, key = t ? `${t.id}:${t.tiers.join('')}:${t.targeting}:${t.rateBuff}:${t.rangeBuff}:${t.stats.detect}:${game.rally}:${[0, 1, 2].map((p) => sim.canUpgrade(t, p)).join()}:${t.spent}` : '';
      if (this.shown.charter !== key) { this.shown.charter = key; this.charter(t); }
      if (t) { this.set('tPops', `${t.pops}`); if (t.stats.attack === 'mill') this.set('tEarned', `${t.earned}`); }
      const dk = `${sim.state}:${sim.wave}`;
      if (this.shown.dispatch !== dk) { this.shown.dispatch = dk; this.dispatch(sim); }
      const pay = sim.earlyBonus(), out = sim.state === 'wave';
      this.set('hornText', out ? 'Holding' : 'Sound the horn'); this.set('hornPay', out ? '' : pay ? `early: +${pay} gold` : 'Space');
      if (this.tipped && !this.tipped.isConnected) this.untip();
      this.boss(UK.bossStatus(sim));
    }

    charter(t) {
      const box = $('charter'), { game } = this, { sim } = game;
      const focused = box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      box.hidden = !t; box.textContent = ''; game.preview = null;
      if (!t) return;
      delete this.shown.tPops; delete this.shown.tEarned;
      const def = UK.TOWERS[t.type], s = t.stats, c = el('canvas');
      this.portrait(c, t.type, t.tiers, 76, 100);
      const line = el('div', 'stats', ...this.facts(t));
      const x = button('x', '×', () => game.select(null)); x.setAttribute('aria-label', 'Close'); x.dataset.k = 'x';
      box.append(el('div', 'head', c, el('div', '', el('h2', '', def.name), line), x));
      def.paths.forEach((path, p) => {
        const row = el('div', 'path'), seals = el('span', 'seals'), block = sim.canUpgrade(t, p), next = path.tiers[t.tiers[p]], limit = UK.pathLimit(t.tiers, p);
        path.tiers.forEach((tier, i) => {
          const state = i < t.tiers[p] ? 'got' : i >= limit ? 'locked' : i === t.tiers[p] ? 'next' : '', seal = el('i', state);
          tip(seal, tier.name, `${tier.text}${state === 'locked' ? ' Locked.' : ''}`);
          seals.append(seal);
        });
        row.append(UK.glyph(path.glyph), el('div', '', el('div', 'name', path.name, seals), el('div', 'name', t.tiers[p] ? path.tiers[t.tiers[p] - 1].name : 'Not started')));
        if (next && (block === '' || block === 'gold')) {
          const b = button('', '', () => game.upgrade(p)), after = t.tiers.slice();
          after[p]++;
          b.append(el('b', '', el('kbd', '', 'ZXC'[p]), next.name), el('span', 'coin', String(sim.upgradeCost(t, p))), el('small', '', next.text));
          // what buying this shuts
          const shuts = def.paths.map((other, q) => (q === p ? '' : UK.pathLimit(after, q) === 0 && limit && UK.pathLimit(t.tiers, q) ? `Locks ${other.name}.` : UK.pathLimit(after, q) < UK.pathLimit(t.tiers, q) && UK.pathLimit(after, q) === 2 ? `Holds ${other.name} at tier 2.` : '')).filter(Boolean);
          if (shuts.length) b.append(el('small', 'shuts', shuts.join(' ')));
          b.disabled = block === 'gold'; b.dataset.k = `u${p}`;
          const peek = (on) => () => { game.preview = on ? p : null; };
          b.addEventListener('pointerenter', peek(true)); b.addEventListener('pointerleave', peek(false)); b.addEventListener('focus', peek(true)); b.addEventListener('blur', peek(false));
          row.append(b);
        } else {
          row.classList.add('shut');
          row.append(el('span', 'shutText', { max: 'Complete.', third: 'Locked: a tower follows two paths at most.', second: 'Locked at tier 2: only one path goes further.' }[block] || ''));
        }
        box.append(row);
      });
      const modes = el('div', 'modes');
      if (['bolt', 'lob', 'seek'].includes(s.attack)) for (const m of UK.TARGETING) { const b = button('', m[0].toUpperCase() + m.slice(1), () => game.aim(m)); b.setAttribute('aria-pressed', t.targeting === m); b.dataset.k = m; modes.append(b); }
      else if (s.attack === 'men') { const b = button('', 'Rally point (R)', () => game.setRally()); b.setAttribute('aria-pressed', game.rally); b.dataset.k = 'rally'; modes.append(b); }
      else modes.append(el('span', 'ownWay', { dogs: 'Dogs choose their own prey.', mill: 'Grinds without orders.', toll: 'Tolls when anything is in earshot.' }[s.attack]));
      const sell = button('sell', 'Sell', () => game.sell()); sell.append(el('span', 'coin', String(sim.sellValue(t)))); sell.dataset.k = 'sell'; sell.setAttribute('aria-label', `Sell for ${sim.sellValue(t)} gold`);
      box.append(el('div', 'foot', modes, sell));
      if (focused) { const b = box.querySelector(`[data-k="${focused}"]`); if (b && !b.disabled) b.focus(); }
    }

    // What a tower does, in numbers, for the head of its charter: ruled rows of an italic label and a figure.
    facts(t) {
      const s = t.stats, out = [], rate = s.rate * (1 + t.rateBuff), pct = (v) => `${num(v * 100)}%`, boost = t.boost || 1, kind = UK.DAMAGE[s.dtype].name.toLowerCase();
      const row = (k, v, id) => { const b = el('b', '', String(v)); if (id) b.id = id; out.push(el('div', 'fact', el('i', '', k), b)); };
      const every = () => row('Every', `${num(1 / rate)} s`), range = () => row('Range', s.everywhere ? 'the whole map' : num(s.range));
      if (s.attack === 'men') {
        row('Men', num(t.units.length)); row('Health', num(s.manHp * boost)); row('A second', `${num(s.dmg * rate * boost)} ${kind}`); row('Back in', `${num(s.respawn)} s`);
      } else if (s.attack === 'dogs') {
        row('Dogs', num(s.dogs)); row('Bite', `${num(s.dmg)} ${kind}`);
        if (s.alpha) row('Great hound', num(s.alpha));
        every(); range();
      } else if (s.attack === 'mill') {
        row('Pops pay', `+${pct(s.goldBoost)}`); row('Slows', pct(s.auraSlow)); range();
        if (s.waveGold) row('Each wave', `+${s.waveGold} gold`);
        if (s.flood) row('Flood', `${num(s.flood)} every ${num(s.floodEvery)} s`);
        row('Earned', t.earned, 'tEarned');
      } else if (s.attack === 'toll') {
        row('Tolls every', `${num(1 / rate)} s`); range(); row('Slows', `${pct(s.slow)} for ${num(s.slowTime)} s`); row('Reveals', `for ${num(s.revealTime)} s`);
        if (s.share) row('Shared', `${num(s.share)} ${kind}`);
      } else {
        row('Damage', `${num(s.dmg)}${s.shots * s.abreast > 1 ? ` × ${s.shots * s.abreast}` : ''} ${kind}`); every(); range();
        if (s.splash) row('Splash', num(s.splash));
        if (s.attack === 'bolt' && s.pierce > 1) row('Through', s.runs ? 'all' : num(s.pierce));
      }
      if (s.detect && s.attack !== 'toll') row('Sees', 'hidden');
      row('Popped', t.pops, 'tPops');
      return out;
    }

    dispatch(sim) {
      const box = $('dispatch'), next = sim.state === 'wave' ? sim.waves[sim.wave - 1] : sim.waves[sim.wave], list = $('dispatchList');
      box.hidden = !next || sim.state === 'won' || sim.state === 'lost';
      if (!next) return;
      $('dispatchTitle').textContent = sim.state === 'wave' ? `Wave ${sim.wave} is on the road` : `Next: wave ${sim.wave + 1}`;
      $('dispatchName').textContent = next.name;
      list.textContent = '';
      const row = UK.marching(next, sim.difficulty);
      list.className = row.length > 9 ? 'many' : row.length > 5 ? 'some' : '';
      for (const r of row) list.append(this.foeCard(r));
      // and, while one wave is out, a small look at the one after it
      const after = sim.state === 'wave' ? sim.waves[sim.wave] : null, peek = $('peek');
      peek.hidden = !after; peek.textContent = '';
      if (after) {
        const row = el('div');
        for (const r of UK.marching(after, sim.difficulty).slice(0, 12)) { const c = el('canvas'); row.append(tip(el('span', '', c), r.def.name, `${r.count}${r.words.length ? `, ${r.words.join(', ')}` : ''}`)); this.foe(c, r.key, 28); }
        peek.append(el('i', '', `Then wave ${sim.wave + 1}`), row);
      }
      $('horn').disabled = sim.state === 'wave';
    }
    foeCard({ key, def, count, words }) {
      const c = el('canvas'), f = el('div', `foe${def.boss ? ' boss' : ''}`, c, def.boss ? '' : count, el('em', '', words[0] || ''));
      tip(f, def.name, `${count}${words.length ? `, ${words.join(', ')}` : ''}. ${def.blurb}`);
      this.foe(c, key);
      return f;
    }

    // The bar of a boss on the field.
    boss(b) {
      const box = $('boss'), k = b ? `${b.kind}:${b.note}` : '';
      if (this.shown.boss !== k) {
        this.shown.boss = k; box.hidden = !b;
        if (b) {
          $('bossName').textContent = b.name; $('bossNote').textContent = b.note;
          const marks = $('bossMarks'); marks.textContent = '';
          for (const n of b.notches) { const i = el('i'); i.style.left = `${n * 100}%`; marks.append(i); }
        }
      }
      if (b) { const w = Math.round(b.hp / b.max * 1000) / 10; if (this.shown.bossHp !== w) { this.shown.bossHp = w; $('bossHp').style.width = `${w}%`; } }
    }

    notice(text) {
      const n = $('notice'); n.textContent = text; n.classList.add('on');
      clearTimeout(this.noticeTimer); this.noticeTimer = setTimeout(() => n.classList.remove('on'), 2600);
    }

    // ---- cards ----
    showPlay(on) { for (const id of ['pennants', 'ledger']) $(id).hidden = !on; if (!on) { $('boss').hidden = true; this.shown.boss = ''; $('dispatch').hidden = true; $('charter').hidden = true; } this.shown.dispatch = this.shown.charter = null; }
    card(...kids) {
      $('notice').classList.remove('on'); this.untip();
      const s = $('screen'), body = el('div', 'body', ...kids);
      s.textContent = ''; s.append(el('div', 'panel', body)); s.hidden = false;
      const first = body.querySelector('.big'); if (first) first.focus({ preventScroll: true });
    }
    closeCard() { $('screen').hidden = true; $('screen').textContent = ''; }

    title() {
      const { game } = this, row = el('div', 'row');
      const draw = () => {
        row.textContent = '';
        for (const k in UK.DIFFICULTY) {
          const d = UK.DIFFICULTY[k], b = button('choice', '', () => { game.difficulty = k; draw(); row.querySelector('[aria-pressed="true"]').focus(); });
          b.append(el('b', '', d.name), el('span', '', `${d.uptime} Morale, ${d.gold} gold`), el('span', '', { easy: 'Raiders are softer and slower.', normal: 'As the old songs tell it.', hard: 'Tougher, faster, dearer.' }[k]));
          b.setAttribute('aria-pressed', game.difficulty === k); row.append(b);
        }
      };
      draw();
      const p = (b, t) => el('p', '', el('b', '', b), ` ${t}`);
      this.card(
        el('p', 'over', 'A keep on a hill at the edge of the realm'), el('h2', '', 'Thornfield Keep'),
        el('p', 'lead', 'Raiders are coming up the road to take it. Raise towers beside the road, stop them before the gate, and keep your Morale above zero for forty waves.'),
        row, el('div', 'row', button('big', 'Defend Thornfield Hill', () => game.start())),
        el('div', 'how',
          p('Build', 'with 1 to 8 or the ledger, then click open ground.'), p('Upgrade', 'a tower by clicking it, or with Z, X and C. One path goes to tier 4, one more to tier 2.'),
          p('Hidden', 'enemies need a tower that can see them.'), p('Armor', 'shrugs off arrows. Bring blast or heavy damage.'),
          p('Look around', 'by dragging, with WASD or the arrow keys, and zoom with the wheel.'), p('Horn', 'is Space. Speed is F, pause is P, sell is Delete, targeting is T.')));
    }
    paused() {
      const { game } = this;
      this.card(el('p', 'over', `Wave ${game.sim.wave} of ${game.sim.waves.length}`), el('h2', '', 'Paused'), el('div', 'row', button('big', 'Resume', () => game.pause(false)), button('plain', 'Start over', () => game.start()), button('plain', 'Change difficulty', () => game.toTitle())));
    }
    // run: the score (src/view/scores.js), or null for the scripted player.
    ended(won, run) {
      const { game } = this, { sim } = game, t = (k, v) => el('div', '', el('b', '', v.toLocaleString('en-US')), k);
      $('boss').hidden = true; this.shown.boss = '';
      this.card(el('p', 'over', `${sim.map.def.name}, ${sim.diff.name}`), el('h2', '', won ? 'The keep stands' : 'The keep has fallen'),
        el('p', 'lead', won ? 'Forty waves broke on the hill. The bards will sing of it.' : `The gate gave way in wave ${sim.wave}. Rest, then raise the towers again.`),
        el('div', 'tally', ...(run ? [t('Score', run.score)] : []), t('Morale kept', sim.uptime), t('Raiders felled', sim.pops), t('Leaks', sim.leaks)),
        el('div', 'row', button('big', won ? 'Defend again' : 'Try again', () => game.start()), button('plain', 'Change difficulty', () => game.toTitle())));
    }
  };
})(globalThis.UK = globalThis.UK || {});
