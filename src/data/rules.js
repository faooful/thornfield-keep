// Numbers that apply to every map and tower.
(function (UK) {
  'use strict';

  UK.RULES = {
    sellRate: 0.7,
    waveBonus: (wave) => 70 + wave * 10,
    earlyCallBonus: 1,          // gold per second of break skipped
    breakSeconds: 20,           // how long after a wave the early call still pays (and, with auto-muster, the pause itself)
    roadHalf: 0.5,              // painted half-width of a road, in tiles
    buildClear: 0.85,           // a tower's tile centre must be this far from every road's centre line
    crowd: 0.3,                 // how far enemies spread across the road
  };

  UK.DIFFICULTY = {
    easy: { name: 'Easy', uptime: 150, gold: 800, hp: 0.85, grow: 0.03, speed: 0.95, cost: 0.9 },
    normal: { name: 'Normal', uptime: 100, gold: 700, hp: 1, grow: 0.04, speed: 1, cost: 1 },
    hard: { name: 'Hard', uptime: 50, gold: 650, hp: 1.2, grow: 0.05, speed: 1.08, cost: 1.1 },
  };

  // What an enemy's health is multiplied by: the difficulty, and growth that builds wave on wave: half of `grow` for
  // each wave from 11 to 20, all of it from 21. Bosses take the difficulty only.
  UK.healthAt = (difficulty, wave, boss) => {
    const d = UK.DIFFICULTY[difficulty];
    return boss ? d.hp : d.hp * (1 + d.grow / 2) ** UK.clamp(wave - 10, 0, 10) * (1 + d.grow) ** Math.max(0, wave - 20);
  };

  // How much of each kind of damage gets through a trait. Anything not listed is 1.
  UK.DAMAGE = {
    pierce: { name: 'Piercing', armored: 0.1 },
    magic: { name: 'Magic', armored: 0.5 },
    fire: { name: 'Fire', armored: 0.5 },
    blast: { name: 'Blast' },
    heavy: { name: 'Heavy' },
  };

  UK.TARGETING = ['first', 'last', 'strong', 'close'];
})(globalThis.UK = globalThis.UK || {});
