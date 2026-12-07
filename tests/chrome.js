// Drives headless Chrome over its debugging port: no packages. Always muted and off the keychain.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

exports.open = async (url, { width = 1440, height = 900, dpr = 1, software = false } = {}) => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'thornfield-keep-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--mute-audio', '--use-mock-keychain', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0',
    '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    ...(software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), `--user-data-dir=${profile}`, `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error(`Chrome did not start: ${text}`)), 20000);
    chrome.stderr.on('data', (d) => { text += d; const m = text.match(/DevTools listening on (ws:\S+)/); if (m) { clearTimeout(timer); resolve(m[1]); } });
  });
  const ws = new WebSocket(address);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0, session;
  const waiting = new Map(), problems = [], logs = [];
  const raw = (method, params = {}, sessionId) => new Promise((resolve, reject) => { waiting.set(++id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.reject(new Error(m.error.message)); else w.resolve(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled') { const t = m.params.args.map((a) => a.value ?? a.description).join(' '); logs.push(t); if (['error', 'warning', 'assert'].includes(m.params.type)) problems.push(`console.${m.params.type}: ${t}`); }
    if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) problems.push(`log: ${m.params.entry.text} ${m.params.entry.url || ''}`);
  });
  const { targetId } = await raw('Target.createTarget', { url: 'about:blank' });
  session = (await raw('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  const send = (method, params) => raw(method, params, session);
  await Promise.all(['Runtime.enable', 'Log.enable', 'Page.enable'].map((m) => send(m)));
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
  await send('Page.navigate', { url });
  const page = {
    problems, logs, send,
    eval: async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    until: async (expression, ms = 60000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) { if (await page.eval(expression).catch(() => false)) return; await page.wait(60); }
      throw new Error(`timed out waiting for ${expression}; problems: ${problems.join(' | ')}`);
    },
    shot: async (file, clip) => { const { data } = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) }); fs.writeFileSync(file, Buffer.from(data, 'base64')); },
    mouse: async (type, x, y, button = 'left') => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : button, clickCount: type === 'mouseMoved' ? 0 : 1 }),
    click: async (x, y, button) => { await page.mouse('mouseMoved', x, y); await page.mouse('mousePressed', x, y, button); await page.mouse('mouseReleased', x, y, button); },
    key: async (key, code = key) => { const text = key.length === 1 ? key : undefined; await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }); },
    close: async () => { const gone = new Promise((r) => chrome.once('exit', r)); await raw('Browser.close').catch(() => {}); ws.close(); await Promise.race([gone, page.wait(3000)]); chrome.kill('SIGKILL'); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); },
  };
  return page;
};
exports.gameUrl = (hash = '') => `file://${path.join(__dirname, '../index.html')}${hash}`;
