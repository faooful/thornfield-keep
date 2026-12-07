// The scripted player: waves 1 to 10 on every difficulty, and all 40 on Easy,. Prints
// what each run cost. Normal and Hard play the 40 as well, for the record: how far three towers of eight get there is not a
// promise, but Hard must get past the Kraken.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const UK = require('./load.js');

const play = (difficulty, seed, waves) => {
  const s = new UK.Sim({ difficulty, seed, waves }), bot = new UK.Bot(s), lows = [];
  let most = 0;
  while (s.state !== 'won' && s.state !== 'lost') {
    assert(s.tick < 60 * 60 * 90, 'the battle ends');
    if (s.tick % 20 === 0 || s.state === 'build') bot.act();
    s.step(); most = Math.max(most, s.enemies.length);
    for (const e of s.events) if (e.type === 'waveEnd') lows.push(s.uptime);
    s.events.length = 0;
  }
  console.log(`# ${difficulty} seed ${seed}, ${waves.length} waves: ${s.state} in wave ${s.wave}, Morale ${s.uptime}/${s.maxUptime}, ${s.towers.length} towers, ${s.gold} gold left, ${(s.tick / 3600).toFixed(1)} min, at most ${most} on the road; after each wave ${lows.join(' ')}`);
  assert.equal(bot.stuck, null);
  return s;
};

for (const difficulty of Object.keys(UK.DIFFICULTY)) {
  test(`holds Thornfield Hill for ten waves on ${difficulty}`, () => {
    for (let seed = 1; seed <= 6; seed++) { const s = play(difficulty, seed, UK.WAVES.slice(0, 10)); assert.equal(s.state, 'won'); assert(s.uptime > s.maxUptime * 0.3); }
  });
}
test('clears all 40 waves on easy', () => {
  for (let seed = 1; seed <= 3; seed++) { const s = play('easy', seed, UK.WAVES); assert.equal(s.state, 'won'); assert(s.uptime > s.maxUptime * 0.3); }
});
test('40 waves on normal and hard', () => {
  assert(play('normal', 1, UK.WAVES).wave >= 30); assert(play('hard', 1, UK.WAVES).wave > 30);
});
