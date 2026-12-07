// The real page in headless Chrome: real clicks and keys, the scripted player through all forty waves with drawing on, frame
// times with 300 enemies, and how steady the picture is. Anything the page complains about fails the run.
//   node tests/page.test.js [flow|towers|auto|fps|steady|pan|zoom|movers] [folder for screenshots]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { open, gameUrl } = require('./chrome.js');

const only = ['flow', 'towers', 'auto', 'fps', 'steady', 'pan', 'zoom', 'movers'].includes(process.argv[2]) ? process.argv[2] : null;
const shots = process.argv[only ? 3 : 2] || fs.mkdtempSync(path.join(os.tmpdir(), 'thornfield-keep-shots-'));
fs.mkdirSync(shots, { recursive: true });
const ready = (page) => page.until('globalThis.UK && UK.game && UK.game.ready');

// Where a tile is on the page, in CSS pixels.
const spot = (page, x, y) => page.eval(`UK.game.view.camera.toCss(${x + 0.5}, ${y + 0.5}, UK.game.assets.terrain.heightAt(${x + 0.5}, ${y + 0.5}))`);

const tests = {
  async flow() {
    const page = await open(gameUrl('#seed=2'));
    await ready(page); await page.wait(900);
    await page.shot(path.join(shots, 'title.png'));
    assert.equal(await page.eval('UK.game.mode'), 'title');
    const big = await page.eval('(()=>{const r=document.querySelector("#screen .big").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await page.click(big.x, big.y);
    assert.equal(await page.eval('UK.game.mode'), 'play');
    // every way of failing to build says why and costs nothing
    await page.key('1');
    assert.equal(await page.eval('UK.game.placing'), 'watchtower');
    let p = await spot(page, 8, 15); await page.click(p.x, p.y);
    assert.equal(await page.eval('UK.game.sim.towers.length'), 0);
    assert.match(await page.eval('document.getElementById("notice").textContent'), /road/);
    // the pointer lands on the tile it points at, up on the terraces as well as down by the water
    for (const [x, y] of [[18, 14], [16, 10], [11, 7], [9, 20], [3, 12], [20, 3]]) {
      p = await spot(page, x, y); await page.mouse('mouseMoved', p.x, p.y);
      const h = await page.eval('({x:UK.game.hover.tx,y:UK.game.hover.ty})');
      assert.deepEqual(h, { x, y }, `pointing at ${x},${y}`);
    }
    p = await spot(page, 18, 14); await page.mouse('mouseMoved', p.x, p.y); await page.wait(120);
    await page.shot(path.join(shots, 'placing.png'));
    await page.click(p.x, p.y);
    assert.equal(await page.eval('UK.game.sim.towers.length'), 1);
    assert.equal(await page.eval('UK.game.selected && UK.game.selected.type'), 'watchtower', 'a new tower opens its charter');
    await page.wait(80);
    assert.equal(await page.eval('document.getElementById("charter").hidden'), false);
    await page.key('z');
    assert.deepEqual(await page.eval('UK.game.selected.tiers'), [1, 0, 0]);
    await page.eval('UK.game.sim.gold = 9000'); await page.wait(80);
    for (const k of ['z', 'z', 'x', 'x', 'x', 'c']) await page.key(k);
    assert.deepEqual(await page.eval('UK.game.selected.tiers'), [3, 2, 0], '4/2/0 holds at the keyboard');
    await page.wait(100);
    assert.equal(await page.eval('document.querySelectorAll("#charter .path.shut").length'), 2);
    assert.equal(await page.eval('(()=>{const r=document.getElementById("charter").getBoundingClientRect();return r.bottom<=innerHeight})()'), true, 'the charter fits');
    await page.key('t'); assert.equal(await page.eval('UK.game.selected.targeting'), 'last');
    await page.wait(250); await page.shot(path.join(shots, 'charter.png'));
    await page.key('Escape'); assert.equal(await page.eval('UK.game.selected'), null);
    p = await spot(page, 18, 14); await page.click(p.x, p.y - 40);
    assert.equal(await page.eval('UK.game.selected && UK.game.selected.tx'), 18, 'clicking its walls selects it');
    await page.key('Delete'); assert.equal(await page.eval('UK.game.sim.towers.length'), 0);
    // horn, speed, pause
    await page.key(' ', 'Space'); assert.equal(await page.eval('UK.game.sim.state'), 'wave');
    await page.key('f'); assert.equal(await page.eval('UK.game.speed'), 2);
    await page.key('p'); assert.equal(await page.eval('UK.game.mode'), 'paused');
    const tick = await page.eval('UK.game.sim.tick'); await page.wait(250);
    assert.equal(await page.eval('UK.game.sim.tick'), tick, 'paused means paused');
    await page.shot(path.join(shots, 'pause.png'));
    await page.key('p'); await page.wait(250);
    assert(await page.eval('UK.game.sim.tick') > tick);
    // drag to look around, and zoom
    const was = await page.eval('UK.game.view.camera.x');
    await page.mouse('mousePressed', 700, 400); await page.mouse('mouseMoved', 620, 400); await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 560, y: 400, button: 'left', buttons: 1 }); await page.mouse('mouseReleased', 560, 400);
    assert(await page.eval('UK.game.view.camera.x') > was + 60);
    const s = await page.eval('UK.game.view.camera.scale'); await page.key('+'); assert.equal(await page.eval('UK.game.view.camera.scale'), s + 1); await page.key('-');
    // losing
    await page.eval('UK.game.sim.uptime = 1; (()=>{const e=UK.game.sim.spawn("null",{route:0,dist:UK.game.sim.map.routes[0].length-0.2});})()');
    await page.until('UK.game.mode === "over"', 5000); await page.wait(200);
    await page.shot(path.join(shots, 'lost.png'));
    assert.match(await page.eval('document.querySelector("#screen h2").textContent'), /fallen/);
    assert.equal(await page.eval('UK.game.sim.uptime'), 0);
    // small and odd windows
    for (const [w, h] of [[1024, 700], [390, 780], [2560, 1440]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await page.wait(200); await page.eval('UK.game.start()'); await page.wait(500);
      await page.shot(path.join(shots, `size-${w}.png`));
      assert.equal(await page.eval('document.documentElement.scrollWidth <= innerWidth'), true, `${w} wide does not scroll`);
    }
    return page;
  },

  // Every tower at every tier 4, drawn while it fights; the charter's locks; moving a rally point with the mouse.
  async towers() {
    const page = await open(gameUrl('#seed=3'));
    await ready(page); await page.wait(400);
    const types = await page.eval('Object.keys(UK.TOWERS)');
    assert.equal(types.length, 8);
    // eight keys, eight cards, and the ledger stands clear of the dispatch at every size people use
    await page.eval('UK.game.start()');
    for (const [w, h] of [[1440, 900], [1280, 720], [1024, 700]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await page.wait(250);
      const fit = await page.eval('(()=>{const r=document.getElementById("ledger").getBoundingClientRect();return {bottom:r.bottom,h:innerHeight,cards:document.querySelectorAll("#cards .card").length}})()');
      assert.equal(fit.cards, 8); assert(fit.bottom <= fit.h, `ledger ends at ${fit.bottom} of ${fit.h} (${w} wide)`);
      await page.shot(path.join(shots, `ledger-${w}.png`));
    }
    for (let i = 0; i < 8; i++) { await page.key(String(i + 1)); assert.equal(await page.eval('UK.TOWERS[UK.game.placing].key'), String(i + 1)); }
    await page.key('Escape');
    for (const [w, h] of [[1280, 720], [1440, 900]]) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await page.wait(200);
      for (const type of types) for (const tiers of [[0, 0, 0], [1, 1, 0], [3, 2, 0], [0, 2, 3]]) {
        await page.eval(`(()=>{const g=UK.game;g.start();g.sim.gold=1e6;const t=g.sim.place('${type}',16,12);${JSON.stringify(tiers)}.forEach((n,p)=>{for(let i=0;i<n;i++)g.sim.upgrade(t.id,p)});g.select(t);g.hud.update()})()`);
        const c = await page.eval(`(()=>{const r=document.getElementById('charter').getBoundingClientRect(),q=(s)=>document.querySelectorAll('#charter '+s).length;return {bottom:r.bottom,h:innerHeight,got:q('.seals .got'),locked:q('.seals .locked'),buttons:q('.path button'),text:document.getElementById('charter').textContent}})()`);
        assert(c.bottom <= c.h, `${type} ${tiers}: the charter ends at ${c.bottom} of ${c.h}`);
        assert.equal(c.got, tiers.reduce((a, b) => a + b)); assert.equal(c.locked, [[0, 0, 0], [1, 1, 0]].some((t) => String(t) === String(tiers)) ? (tiers[0] ? 4 : 0) : 6, `${type} ${tiers} locks`);
        assert.equal(c.buttons, { '0,0,0': 3, '1,1,0': 2, '3,2,0': 1, '0,2,3': 1 }[String(tiers)]);
        assert(!/undefined|NaN/.test(c.text), c.text);
      }
    }
    // what an upgrade would shut is said before it is bought, and pointing at one that reaches further shows the ring
    await page.eval(`(()=>{const g=UK.game;g.start();g.sim.gold=1e6;const t=g.sim.place('barracks',18,12);g.sim.upgrade(t.id,0);g.sim.upgrade(t.id,0);g.sim.upgrade(t.id,2);g.select(t);g.hud.update()})()`);
    await page.wait(80);
    assert.match(await page.eval('document.querySelector("#charter .path button").textContent'), /Captain of the Guard.*Holds Command at tier 2/);
    const up = await page.eval('(()=>{const b=document.querySelector(`[data-k="u2"]`).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()');
    await page.mouse('mouseMoved', up.x, up.y); await page.wait(80);
    assert.equal(await page.eval('UK.game.preview'), 2); await page.wait(200);
    await page.shot(path.join(shots, 'range-preview.png'));
    await page.mouse('mouseMoved', 700, 300); await page.wait(60); assert.equal(await page.eval('UK.game.preview'), null);
    // rally: too far is refused with a reason, the road in range is taken
    await page.key('r'); assert.equal(await page.eval('UK.game.rally'), true);
    let p = await spot(page, 8, 15); await page.click(p.x, p.y);
    assert.equal(await page.eval('UK.game.rally'), true); assert.match(await page.eval('document.getElementById("notice").textContent'), /Too far/);
    p = await page.eval(`UK.game.view.camera.toCss(19.6,13.5,UK.game.assets.terrain.heightAt(19.6,13.5))`); await page.mouse('mouseMoved', p.x, p.y); await page.wait(120);
    await page.shot(path.join(shots, 'rally.png')); await page.click(p.x, p.y);
    assert.equal(await page.eval('UK.game.rally'), false); assert(Math.abs(await page.eval('UK.game.selected.rally.x') - 19.6) < 0.4);
    // the 24
    let done = 0;
    for (const type of types) for (let path = 0; path < 3; path++) {
      const r = await page.eval(`(async()=>{const g=UK.game;g.start();const s=g.sim;s.gold=1e6;const t=s.place('${type}',18,12),tiers=[0,0,0];tiers[${path}]=4;tiers[${(path + 1) % 3}]=2;
        tiers.forEach((n,p)=>{for(let i=0;i<n;i++)if(!s.upgrade(t.id,p))throw new Error('upgrade '+p)});{const w=s.place('watchtower',18,10);for(const p of [0,0,0,0])s.upgrade(w.id,p)}s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];g.assets.work(4000);
        const kinds=Object.keys(UK.ENEMIES).slice(0,4);for(let i=0;i<40;i++){const e=s.spawn(kinds[i%4],{route:i%2,dist:(i%2?39:33)-i*0.3})}
        let fired=0;for(let f=0;f<240;f++){g.tick(1/30);if(t.shotAge<0.1||(t.units||[]).some(u=>u.struck<0.1))fired++;if(f%40===0)await new Promise(r=>setTimeout(r))}
        return {fired,damage:t.damage,earned:t.earned,tiers:t.tiers,queue:g.assets.queue.length}})()`);
      assert.equal(r.tiers[path], 4);
      assert(type === 'mill' ? r.earned > 0 || path > 0 : r.fired > 0, `${type} path ${path} acted: ${JSON.stringify(r)}`);
      assert.deepEqual(page.problems, [], `${type} path ${path}`);
      done++;
    }
    console.log(`towers  ${done} tier-4 upgrades drawn in a fight, nothing complained`);
    return page;
  },

  async auto() {
    const page = await open(gameUrl('#seed=3,demo'));
    await ready(page); await page.wait(600);
    const waves = {};
    for (;;) {
      // a second of battle at a time, drawn at 12 frames a second
      const s = await page.eval(`(async()=>{const g=UK.game;for(let f=0;f<12&&g.mode==='play';f++){g.speed=3;for(let k=0;k<3&&g.mode==='play';k++){g.tick(0.0277)}await 0}return {mode:g.mode,wave:g.sim.wave,uptime:g.sim.uptime,enemies:g.sim.enemies.length,boss:!!UK.bossStatus(g.sim),tick:g.sim.tick,stuck:g.bot&&g.bot.stuck}})()`);
      if (!waves[s.wave]) { waves[s.wave] = true; process.stdout.write(`${s.wave} `); }
      if (s.wave === 10 && s.enemies > 34 && !waves.shot) { waves.shot = true; await page.wait(200); await page.shot(path.join(shots, 'wave10.png')); }
      for (const w of [20, 40]) {
        if (s.wave !== w || !s.boss || waves[`boss${w}`]) continue;
        waves[`boss${w}`] = true; await page.wait(200); await page.shot(path.join(shots, `wave${w}.png`));
        // the bar at the top names the boss and has a notch where each phase begins; the dispatch shows it as a boss card
        const bar = await page.eval('({shown:!document.getElementById("boss").hidden,name:document.getElementById("bossName").textContent,width:parseFloat(document.getElementById("bossHp").style.width),notches:document.querySelectorAll("#bossMarks i").length,card:!!document.querySelector("#dispatchList .foe.boss canvas")})');
        assert.equal(bar.shown, true, `a bar for the boss of wave ${w}`);
        assert.equal(bar.name, w === 20 ? 'The Storm Herald' : 'The Eclipse');
        assert(bar.width > 0 && bar.width <= 100, 'the bar shows its health');
        assert(bar.notches >= 1, 'phases are marked');
        assert(bar.card, 'the dispatch shows the boss');
      }
      // while a wave is out, the dispatch looks ahead at the one after it
      if (s.wave === 12 && !waves.peek) { waves.peek = true; assert(await page.eval('!document.getElementById("peek").hidden && document.querySelectorAll("#peek canvas").length > 0'), 'the next wave is previewed'); }
      assert.equal(s.stuck, null);
      if (s.mode !== 'play') { assert.equal(s.mode, 'over'); break; }
      assert(s.tick < 60 * 60 * 80, 'forty waves in under eighty minutes of battle');
    }
    await page.wait(400); await page.shot(path.join(shots, 'won.png'));
    const end = await page.eval('({state:UK.game.sim.state,uptime:UK.game.sim.uptime,title:document.querySelector("#screen h2").textContent})');
    assert.equal(end.state, 'won'); assert.match(end.title, /stands/);
    console.log(`: won with ${end.uptime} Morale`);
    return page;
  },

  async fps() {
    for (const [dpr, width, height] of [[1, 1440, 900], [2, 1440, 900]]) {
      const page = await open(gameUrl('#seed=3'), { dpr, width, height });
      await ready(page); await page.wait(600);
      // a late-game field: 14 towers at tier 4 (a great hound's worth of dogs, spearmen on the road), 300 enemies that will not die (one of them the Eclipse), spread over the whole road
      await page.eval(`(()=>{const g=UK.game;g.start();const s=g.sim;s.gold=1e6;
        const spots=[['watchtower',18,14],['watchtower',16,12],['spire',18,12],['trebuchet',16,10],['trebuchet',19,11],['spire',11,7],['watchtower',16,7],['watchtower',9,6],['ballista',9,15],['barracks',12,12],['kennel',19,12],['bell',18,10],['mill',16,14],['kennel',12,7]];
        for(const [t,x,y] of spots){const w=s.place(t,x,y);if(!w)throw new Error('no room '+x+','+y);for(const p of t==='kennel'?[1,1,1,1,0,0]:[0,0,0,0,1,1])s.upgrade(w.id,p)}
        s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];
        const types=Object.keys(UK.ENEMIES).filter((k)=>!UK.ENEMIES[k].boss);for(let i=0;i<300;i++){const e=s.spawn(i===150?'outage':types[i%types.length],{route:i%2,dist:3+(i/300)*42});e.def={...e.def,speed:e.def.speed*0.25};e.hp=e.maxHp=1e7}})()`);
      await page.wait(2500);                // let the moving parts of the towers get drawn
      await page.eval('UK.game.frames.length = 0');
      await page.wait(8000);
      const f = await page.eval(`(()=>{const q=(l,p)=>l.slice().sort((a,b)=>a-b)[Math.floor(l.length*p)];const fr=UK.game.frames,gap=fr.map(x=>x.gap),cpu=fr.map(x=>x.cpu);return {n:fr.length,enemies:UK.game.sim.enemies.length,gap50:q(gap,.5),gap95:q(gap,.95),cpu50:q(cpu,.5),cpu95:q(cpu,.95),cpuMax:Math.max(...cpu)}})()`);
      await page.shot(path.join(shots, `fps-${dpr}x.png`));
      console.log(`fps  ${width}x${height} @${dpr}x, ${f.enemies} enemies, ${f.n} frames: median ${(1000 / f.gap50).toFixed(1)} fps (p5 ${(1000 / f.gap95).toFixed(1)}), script per frame median ${f.cpu50.toFixed(2)} ms, p95 ${f.cpu95.toFixed(2)} ms, max ${f.cpuMax.toFixed(1)} ms`);
      assert.equal(f.enemies, 300);
      assert(1000 / f.gap50 >= 55, 'median of at least 55 fps');
      assert.deepEqual(page.problems, []);
      if (dpr === 2) return page;
      await page.close();
    }
    return null;
  },

  // Nothing flashes. Reads the picture back frame by frame through a busy fight, with every kind of raider, the Storm parting, half of it falling
  // and the Eclipse changing phase. Walkers (enemies, men, dogs) are left out: a column passing a
  // spot changes it as often as they come, which is movement. Everything the game adds on top must be steady.
  async steady() { return fight('steady', {}); },
  // The same while the view pans at the speed of the arrow keys, left and back: the dots are locked to the map, so measured in patches
  // that move with the map nothing may swing more than when the view stands still.
  async pan() { return fight('pan', { pan: true }); },
  // The same through steps of zoom in and out: each step is one change of the whole picture, never a flicker, and in between it holds still.
  async zoom() { return fight('zoom', { zoom: true }); },
  // The same with the walkers drawn: enemies, men and dogs. A walker passing is movement and swings its patch as often as walkers come, so this
  // one is measured and printed against the same limits, for the owner to judge.
  async movers() { return fight('movers', { walkers: true }); },
};

// The fight behind steady, pan, zoom and movers. Each frame the field is read back at full size and cut into 20 x 20 patches, exact
// averages of their pixels (a scaled drawImage of a WebGL canvas samples a few pixels, which turns dots into false flicker). The patches
// follow the map when the view moves.
async function fight(name, { walkers = false, pan = false, zoom = false }) {
  const page = await open(gameUrl('#seed=3'));
  await ready(page); await page.wait(400);
  const r = await page.eval(`(async()=>{
    const walkers=${walkers},pan=${pan},zoom=${zoom};
    if(!walkers)UK.Renderer.prototype.drawEnemy=UK.Renderer.prototype.drawUnit=()=>{};const g=UK.game;g.start();const s=g.sim;s.gold=1e6;
    for(const [t,x,y,p] of [['watchtower',18,14,[1,1,1,1]],['spire',18,12,[0,0,0,0]],['trebuchet',16,10,[0,0,0,0,1,1]],['trebuchet',19,11,[1,1,1,1]],['spire',16,12,[2,2,2,2]],['barracks',18,10,[2,2]],['bell',20,11,[0,0,0,0]],['kennel',19,12,[1,1,1,1]],['mill',16,14,[1,1,1,1]],['ballista',15,11,[1,1,1,1]]]){const w=s.place(t,x,y);for(const q of p)s.upgrade(w.id,q)}
    s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];
    const kinds=Object.keys(UK.ENEMIES).filter((k)=>!UK.ENEMIES[k].boss&&!UK.ENEMIES[k].layer);const feed=(f)=>{for(let i=0;i<40;i++)s.spawn(kinds[(i+f)%kinds.length],{route:i%2,dist:28+i*0.35});if(f===120){for(const [type,left] of [['storm',0.52],['outage',0.3],['squall',0.02]]){const b=s.spawn(type,{route:type==='outage'?1:0,dist:30});b.hp=b.maxHp*left}}};
    for(let i=0;i<40;i++)g.tick(1/60);
    const field=document.getElementById('field'),cam=g.view.camera,P=20,W=Math.floor(field.width/P),H=Math.floor(field.height/P),full=document.createElement('canvas');full.width=field.width;full.height=field.height;const fx=full.getContext('2d',{willReadFrequently:true});
    // where map pixel 0 is on the screen, exactly as the renderer puts it
    const origin=()=>{const k=cam.scale,cx=cam.x-cam.devW/(2*k),cy=cam.y-cam.devH/(2*k),ox=Math.floor(cx),oy=Math.floor(cy);return [Math.round((ox-cx)*k)-ox*k,Math.round((oy-cy)*k)-oy*k]};
    let last=null,whole=0,worst=0,steps=0,o0=origin(),k0=cam.scale;const turns=new Uint16Array(W*H),dir=new Int8Array(W*H),ref=new Float32Array(W*H).fill(-1);
    const frames=600;
    for(let f=0;f<frames;f++){
      if(f%120===0)feed(f);
      if(pan){const t=(f%180)/180;cam.pan(t<0.5?-620/60:620/60,0)}
      if(zoom&&f%100===50){cam.zoom(f%200===50?1:-1);steps++}
      g.tick(1/60);
      fx.drawImage(field,0,0);
      const d=fx.getImageData(0,0,full.width,full.height).data,o=origin(),l=new Float32Array(W*H),n=new Uint16Array(W*H);let mean=0;
      if(cam.scale!==k0){k0=cam.scale;o0=o;ref.fill(-1);dir.fill(0);last=null}
      const ax=o[0]-o0[0],ay=o[1]-o0[1];
      for(let y=0;y<full.height;y++){const by=Math.floor((y-ay)/P);if(by<0||by>=H)continue;for(let x=0;x<full.width;x++){const bx=Math.floor((x-ax)/P);if(bx<0||bx>=W)continue;const q=(y*full.width+x)*4,b=by*W+bx;l[b]+=(d[q]*.3+d[q+1]*.59+d[q+2]*.11)/255;n[b]++}}
      let all=0;for(let i=0;i<W*H;i++){if(n[i]===P*P){l[i]/=n[i];mean+=l[i];all++}else l[i]=-1}mean/=all||1;
      if(last){whole=Math.max(whole,Math.abs(mean-last.mean))}
      for(let i=0;i<W*H;i++){ if(l[i]<0)continue; if(ref[i]<0){ref[i]=l[i];continue} const v=l[i]-ref[i]; if(v>.1&&dir[i]!==1){if(dir[i])turns[i]++;dir[i]=1;ref[i]=l[i]}else if(v<-.1&&dir[i]!==-1){if(dir[i])turns[i]++;dir[i]=-1;ref[i]=l[i]}else if((dir[i]===1&&l[i]>ref[i])||(dir[i]===-1&&l[i]<ref[i]))ref[i]=l[i] }
      last={mean};
      if(f%20===0)await new Promise(r=>setTimeout(r));
    }
    let busy=0;const where=[];turns.forEach((t,i)=>{worst=Math.max(worst,t);if(t/(frames/60)>6){busy++;where.push((i%W)*P+P/2+','+((i/W|0)*P+P/2))}});
    return {whole,worst:worst/(frames/60),busy,cells:W*H,where,steps,pops:s.pops,bosses:s.enemies.filter((e)=>e.def.boss).map((e)=>e.type+':'+(e.phase||'')).join(' ')||'down'};
  })()`);
  console.log(`${name}  whole picture changes at most ${(r.whole * 100).toFixed(2)}% between frames${zoom ? ` (zoom steps ${r.steps} excluded from patches)` : ''}; ${r.busy} of ${r.cells} patches swing by a tenth more than three times a second (worst ${(r.worst / 2).toFixed(1)}); ${r.pops} pops, bosses ${r.bosses}${r.busy ? ` at ${r.where.slice(0, 40).join(' ')}` : ''}`);
  assert(r.pops > 20, 'a real fight');
  if (!zoom) assert(r.whole < 0.005, 'the picture never changes brightness as a whole');
  assert.equal(r.busy, 0, 'no patch flickers');
  await page.shot(path.join(shots, `${name}.png`));
  return page;
}

(async () => {
  let failed = 0;
  for (const name of only ? [only] : Object.keys(tests)) {
    try {
      const page = await tests[name]();
      if (page) { assert.deepEqual(page.problems, [], 'the page complained'); await page.close(); }
      console.log(`TEST ${name} PASS`);
    } catch (e) { failed++; console.log(`TEST ${name} FAIL ${e.stack}`); }
  }
  console.log(`screenshots: ${shots}`);
  process.exit(failed ? 1 : 0);
})();
