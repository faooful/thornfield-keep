// The pictures that show the game: node tests/shots.js [folder] [name..., tiers, or small]. Each one is the real page, played by the scripted player
// to a chosen moment with the same seed every time, then left running long enough for the effects to be the live ones.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { open, gameUrl } = require('./chrome.js');

const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'thornfield-keep-shots-'));
fs.mkdirSync(out, { recursive: true });

// Plays to wave `wave` and then until `then` (an expression on the sim `s`) holds, without drawing, and drops the events so
// that their effects do not all appear at once.
const play = (wave, then) => `(()=>{const g=UK.game,s=g.sim,bot=g.bot||new UK.Bot(s);for(let i=0;i<120000&&!(s.wave>=${wave}&&${then});i++){if(s.tick%20===0)bot.act();s.step();s.events.length=0}if(!(s.wave>=${wave}&&${then}))throw new Error('never got there');g.bot=bot})()`;

// Goes straight to a wave, with what the scripted player would have built for `gold` by then.
const jump = (wave, gold, then) => `(()=>{const g=UK.game,s=g.sim,bot=g.bot||new UK.Bot(s);document.getElementById('notice').classList.remove('on');s.wave=${wave - 1};s.gold+=${gold};bot.act();for(let i=0;i<60000&&!(${then});i++){if(s.tick%20===0)bot.act();s.step();s.events.length=0}if(!(${then}))throw new Error('never got there');g.bot=bot})()`;
const bare = `for(const id of ['lintel','pennants','ledger','dispatch','notice','charter','boss'])document.getElementById(id).style.visibility='hidden'`;
const look = (x, y) => `(()=>{const c=UK.game.view.camera,p=UK.toScreen(${x},${y},UK.game.assets.terrain.heightAt(${x},${y}));c.x=p.x;c.y=p.y-20;c.settle()})()`;
const at = (type) => `(()=>{const e=UK.game.sim.enemies.find((e)=>e.type==='${type}'),c=UK.game.view.camera,p=UK.toScreen(e.x,e.y,UK.game.assets.terrain.heightAt(e.x,e.y));c.x=p.x;c.y=p.y-30;c.settle()})()`;

const SHOTS = {
  title: { hash: '#seed=3' },
  battle: { play: play(10, 's.enemies.filter((e)=>e.dist>25).length>=12') },
  charter: { play: play(9, 's.enemies.filter((e)=>e.dist>22).length>=8'), after: "UK.game.select(UK.game.sim.towers.find((t)=>t.type==='trebuchet'))" },
  close: { play: play(10, 's.enemies.filter((e)=>e.dist>25).length>=12'), dpr: 2, after: 'UK.game.view.camera.zoom(1)' },
  storm: { play: jump(20, 13000, "s.towers.some((t)=>t.silenced>3)&&s.enemies.some((e)=>e.type==='storm'&&e.dist>14)") },
  parted: { play: jump(20, 13000, "s.enemies.some((e)=>e.type==='squall'&&e.age>2)"), dpr: 2, after: `${at('squall')};UK.game.view.camera.zoom(1);${at('squall')}`, wait: 1200 },
  outage: { play: jump(40, 70000, "s.enemies.some((e)=>e.type==='outage'&&e.dist>16)&&s.enemies.length>40"), hash: '#seed=3,demo,difficulty=normal' },
  armored: { play: jump(40, 70000, "s.enemies.some((e)=>e.phase===2)"), dpr: 2, after: `${at('outage')};UK.game.view.camera.zoom(1);${at('outage')}`, wait: 2500 },
  running: { play: jump(40, 70000, "s.enemies.some((e)=>e.phase===3&&e.out>0)"), dpr: 2, after: `${at('outage')};UK.game.view.camera.zoom(1);${at('outage')}`, wait: 2500 },
  kraken: { play: jump(30, 33000, "s.enemies.some((e)=>e.type==='kraken'&&e.rest>4)"), hash: '#seed=3,demo,difficulty=hard', dpr: 2, after: look(18.4, 18.4) },
  // 300 raiders in packs, as a wave sends them
  horde: { hash: '#seed=3', wait: 3000, play: `(()=>{const g=UK.game;g.start();document.getElementById('notice').classList.remove('on');const s=g.sim;s.gold=1e6;
    for(const [t,x,y] of [['watchtower',18,14],['spire',18,12],['trebuchet',16,10],['barracks',12,12],['bell',18,10],['mill',16,14]]){const w=s.place(t,x,y);for(const p of [0,0,0,1,1])s.upgrade(w.id,p)}
    s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];let n=0,d=4.5;
    for(const [k,c,gap] of [['ddos',70,0.09],['null',50,0.16],['monolith',10,0.5],['cold',30,0.22],['zombie',30,0.2],['drift',24,0.22],['debt',3,1.2],['leak',20,0.3],['race',24,0.22],['noisy',9,0.5],['cascade',14,0.4],['flaky',16,0.24]])for(let i=0;i<c;i++,n++){const e=s.spawn(k,{route:n%2,dist:d});d+=gap*0.72;e.hp=e.maxHp=1e6;if(k==='race'&&!(i%2))e.other=true}})()`, after: "(()=>{const c=UK.game.view.camera;c.x=60;c.y=470;c.settle()})()" },
  // every status shape at once, each on its own enemy, and all of them on a boss
  status: { hash: '#seed=3', dpr: 2, wait: 1200, play: `(()=>{const g=UK.game;g.start();document.getElementById('notice').classList.remove('on');const s=g.sim;s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];
    const all={slow:{slow:0.4,slowTime:99},burn:{burn:0.001,burnTime:99},mark:{mark:0.1,markTime:99},stun:{stun:99},sunder:{sundered:99},curse:{cursed:99},seen:{revealed:99},prime:{primed:99}};
    const put=(k,d,o,t)=>{const e=s.spawn(k,{route:1,dist:d,traits:t});Object.assign(e,o);e.stay=d;return e};
    let d=34;for(const [k,o,t] of [['null',all.slow],['cold',all.burn],['zombie',all.mark],['drift',all.stun],['monolith',{...all.sunder,sinceHit:0}],['leak',{...all.curse,hp:20}],['leak',{hp:30,sinceHit:99}],['flaky',all.seen],['flaky',{}],['race',all.prime],['cold',{...all.slow,...all.burn,...all.mark},{armored:true}],['null',{shield:30,shieldFull:30,hp:5}],['monolith',{shield:9,shieldFull:30}]]){put(k,d,o,t);d-=k==='monolith'?1.5:1.2}
    const b=put('monolith',d-0.3,{sinceHit:0,hp:90});const step=s.step.bind(s);s.step=()=>{step();b.sinceHit=0;for(const e of s.enemies)if(e.stay!==undefined){e.dist=e.stay;if(e.traits.regen&&e.hp>e.maxHp*0.8)e.hp=e.maxHp*0.5}};
    const c=g.view.camera,q={};s.map.at(1,25,q);const p=UK.toScreen(q.x,q.y,1);c.x=p.x;c.y=p.y;c.settle();document.getElementById('ledger').style.visibility='hidden'})()` },
  // the loading card part way, as it opens; the hill bare, as a whole block on blank paper; a wave at the reference's dot (3 screen pixels
  // a dot on a 2x screen); and 300 raiders on the whole hill
  loading: { after: "(()=>{document.getElementById('loading').classList.remove('gone');document.getElementById('loadBar').style.width='62%';document.getElementById('loadText').textContent='Planting the woods'})()", size: [960, 600] },
  hill: { hash: '#seed=3', size: [1700, 1060], after: `(()=>{const g=UK.game;g.start();${bare};document.getElementById('notice').classList.remove('on');const c=g.view.camera;c.x=-10;c.y=372;c.settle()})()` },
  wave: { play: play(10, 's.enemies.filter((e)=>e.dist>25).length>=24'), dpr: 2, after: look(12.6, 17.4) },
  crowd: { hash: '#seed=3', size: [1700, 1060], wait: 1500, play: `(()=>{const g=UK.game;g.start();const s=g.sim;s.gold=1e6;
    for(const [t,x,y] of [['watchtower',18,14],['spire',18,12],['trebuchet',16,10],['ballista',9,15],['barracks',12,12],['kennel',19,12],['bell',18,10],['mill',16,14],['watchtower',9,6],['spire',11,7]]){const w=s.place(t,x,y);for(const p of [0,0,0,1,1])s.upgrade(w.id,p)}
    s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];const kinds=Object.keys(UK.ENEMIES).filter((k)=>!UK.ENEMIES[k].boss&&!UK.ENEMIES[k].layer);
    for(let i=0;i<300;i++){const e=s.spawn(kinds[i%kinds.length],{route:i%2,dist:5+i*0.13});e.hp=e.maxHp=1e6}${bare};const c=g.view.camera;c.x=-10;c.y=372;c.settle()})()` },
  // a tower in hand over open ground: its ghost, its reach (and what is too near to hit), the corners of the tiles that would take it
  placing: { hash: '#seed=3', dpr: 2, play: "(()=>{const g=UK.game;g.start();g.sim.gold=2000;document.getElementById('notice').classList.remove('on');g.choose('trebuchet')})()", after: `(()=>{const g=UK.game;${look(16.5, 12.5)};g.hover={x:16.5,y:12.5,tx:16,ty:12,cx:720,cy:450}})()` },
  // the page's own cards: a tower hard up for gold with its note, the pause and end cards
  notes: { play: play(9, 's.enemies.filter((e)=>e.dist>22).length>=8'), after: "(()=>{const g=UK.game;document.getElementById('notice').classList.remove('on');g.select(g.sim.towers.find((t)=>t.type==='spire'));g.sim.uptime=24;g.hud.update();g.hud.tip(document.querySelectorAll('.card')[3])})()", wait: 900 },
  next: { play: "(()=>{const g=UK.game,s=g.sim;s.wave=24;s.gold=2400;const b=new UK.Bot(s);b.act();s.state='build';s.groups=[];s.wave=24;s.breakLeft=14;g.bot=null})()" },
};

// Small and odd windows: a phone, the same on its side, a tablet, a big screen at two pixels a dot; as a wave comes, with a tower's charter open.
for (const [name, size, dpr] of [['phone', [390, 780], 2], ['phone-wide', [844, 390], 2], ['tablet', [768, 1024], 1], ['big', [2560, 1440], 1]]) {
  SHOTS[`small-${name}`] = { only: 'small', size, dpr, play: play(9, 's.enemies.filter((e)=>e.dist>22).length>=8') };
  SHOTS[`small-${name}-charter`] = { ...SHOTS[`small-${name}`], after: "UK.game.select(UK.game.sim.towers.find((t)=>t.type==='trebuchet'))" };
}
SHOTS['small-phone-title'] = { only: 'small', size: [390, 780], dpr: 2, hash: '#seed=3' };

// Each tower's three tier 4s (with a crosspath), side by side in a fight: node tests/shots.js [folder] tiers
const tiers = (type) => ({
  hash: '#seed=3', clip: { x: 300, y: 60, width: 840, height: 720 }, wait: 4200,
  play: `(()=>{const g=UK.game;g.difficulty='normal';g.start();const s=g.sim;s.gold=1e6;
    [[15,11,[4,2,0]],[17,11,[0,4,2]],[19,11,[2,0,4]]].forEach(([x,y,t])=>{const w=s.place('${type}',x,y);if(!w)throw new Error(s.canPlace('${type}',x,y));t.forEach((n,p)=>{for(let i=0;i<n;i++)if(!s.upgrade(w.id,p))throw new Error('upgrade')})});
    s.startWave();s.groups=[{type:'null',n:1,left:1,gap:1,wait:1e9}];
    for(let i=0;i<60*5;i++){s.step();s.events.length=0}
    const kinds=['null','leak','null','null','flaky','null','null','leak','null','null','monolith'];
    for(let i=0;i<34;i++){const e=s.spawn(kinds[i%11],{route:0,dist:35-i*0.42,traits:i%11===4?{hidden:false}:undefined});e.hp=e.maxHp*=14}
    g.assets.work(6000);const c=g.view.camera;c.zoom(1);const p=UK.toScreen(17.6,12.2,0.8);c.x=p.x+10;c.y=p.y;c.settle()})()`,
});
for (const type of ['watchtower', 'trebuchet', 'spire', 'barracks', 'mill', 'ballista', 'kennel', 'bell']) SHOTS[`tier4-${type}`] = { ...tiers(type), only: 'tiers' };

(async () => {
  const want = process.argv.slice(3);
  let failed = 0;
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (want.length ? !want.includes(name) && !want.includes(shot.only) : shot.only) continue;
    const [width, height] = shot.size || [1440, 900], page = await open(gameUrl(shot.hash || '#seed=3,demo'), { dpr: shot.dpr || 1, width, height });
    await page.until('globalThis.UK && UK.game && UK.game.ready');
    await page.wait(900);
    if (shot.play) await page.eval(shot.play);
    if (shot.after) await page.eval(shot.after);
    await page.wait(shot.wait || (shot.play ? 2500 : 300));
    const file = path.join(out, `${name}.png`);
    await page.shot(file, shot.clip);
    failed += page.problems.length;
    console.log(`${file}  ${page.problems.length} problems ${page.problems.slice(0, 3).join(' | ')}`);
    await page.close();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
