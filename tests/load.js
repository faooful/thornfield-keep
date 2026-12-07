// Loads the game's scripts that need no browser, in the order index.html lists them.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="(src\/(?:core\.js|data\/[^"]+|sim\/[^"]+))"><\/script>/g)].map((m) => m[1]);
for (const file of scripts) require(path.join(root, file));
module.exports = globalThis.UK;
