// The pixel audit: every pixel of a picture must be paper #EDE0C9 or ink #231811.
//   node tests/audit.js a.png [b.png ...]    prints the colours of each and fails on any third one
const { execFileSync } = require('node:child_process');

const PAPER = '237,224,201', INK = '35,24,17';
let bad = 0;
for (const file of process.argv.slice(2)) {
  const raw = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 });
  const count = new Map();
  for (let i = 0; i < raw.length; i += 3) { const k = `${raw[i]},${raw[i + 1]},${raw[i + 2]}`; count.set(k, (count.get(k) || 0) + 1); }
  const n = raw.length / 3, others = [...count].filter(([k]) => k !== PAPER && k !== INK).sort((a, b) => b[1] - a[1]);
  const pct = (k) => `${(((count.get(k) || 0) / n) * 100).toFixed(1)}%`;
  console.log(`${others.length ? 'FAIL' : 'ok  '} ${file}: ${count.size} colours, paper ${pct(PAPER)}, ink ${pct(INK)}${others.length ? `, others ${others.slice(0, 6).map(([k, v]) => `rgb(${k}) x${v}`).join(' ')}` : ''}`);
  if (others.length) bad++;
}
process.exit(bad ? 1 : 0);
