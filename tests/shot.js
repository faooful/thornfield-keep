// A picture of the running game: node tests/shot.js out.png [hash] [WxH] [dpr] [js to run before it, may be async]
const { open, gameUrl } = require('./chrome.js');

(async () => {
  const [out, hash = '', size = '1440x900', dpr = '1', js = ''] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
  const page = await open(gameUrl(hash), { width, height, dpr: +dpr });
  const t = Date.now();
  await page.until('globalThis.UK && UK.game && UK.game.ready');
  const loaded = Date.now() - t;
  await page.wait(900);
  if (js) console.log(await page.eval(`(async()=>{${js}})()`));
  await page.wait(250);
  await page.shot(out);
  console.log(`saved ${out}, loaded in ${loaded} ms, ${page.problems.length} problems ${page.problems.slice(0, 5).join(' | ')}`);
  await page.close();
  process.exit(page.problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
