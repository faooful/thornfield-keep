// Waves as data. A group: what, how many, seconds between them, seconds after the wave starts. route pins a group to one
// of the map's routes (by index); without it, groups alternate between routes. traits adds traits to that group only.
// pack: that many step out together on the same route (n still counts every one). only: the difficulty it appears on.
(function (UK) {
  'use strict';

  const g = (type, n, gap, at = 0, extra = {}) => ({ type, n, gap, at, ...extra });
  const pairs = (n, gap, at = 0) => g('race', n * 2, gap, at, { pack: 2 });
  const hidden = { traits: { hidden: true } }, armored = { traits: { armored: true } };

  UK.WAVES = [
    { name: 'First horn of the night', groups: [g('null', 10, 1.1)] },
    { name: 'They were only scouts', groups: [g('null', 16, 0.8)] },
    { name: 'Lights in the marsh', groups: [g('null', 10, 0.8), g('flaky', 5, 1.4, 6)] },
    { name: 'Something in the well', groups: [g('leak', 4, 2.4), g('null', 12, 0.6, 8)] },
    { name: 'The imp tide', groups: [g('null', 30, 0.4)] },
    { name: 'Now you see them', groups: [g('flaky', 12, 0.9), g('leak', 4, 2.2, 6)] },
    { name: 'The stone wakes', groups: [g('monolith', 1, 1), g('null', 18, 0.55, 4)] },
    { name: 'Overflowing', groups: [g('leak', 12, 1.3), g('flaky', 8, 0.9, 10)] },
    { name: 'What the map left out', groups: [g('monolith', 2, 7), g('flaky', 14, 0.7, 5), g('null', 20, 0.4, 14)] },
    { name: 'The long night', groups: [g('leak', 10, 1, 0), g('monolith', 4, 5, 8), g('null', 34, 0.3, 14), g('flaky', 16, 0.6, 20)] },

    { name: 'The hunt begins', groups: [g('cold', 20, 0.8), g('null', 26, 0.45, 5)] },
    { name: 'From every cellar', groups: [g('ddos', 90, 0.18)] },
    { name: 'The barrow opens', groups: [g('zombie', 16, 1), g('flaky', 14, 0.9, 5)] },
    { name: 'The bog spills', groups: [g('leak', 26, 0.8), g('cold', 18, 0.7, 9)] },
    { name: 'Two of everything', groups: [pairs(14, 1.5)] },
    { name: 'Older than the keep', groups: [g('monolith', 10, 2.6), g('ddos', 60, 0.22, 6)] },
    { name: 'Trickery', groups: [g('drift', 20, 0.9), g('zombie', 16, 1, 5)] },
    { name: 'The landslide', groups: [g('cascade', 16, 1.5)] },
    { name: 'A quiet harvest', groups: [g('flaky', 30, 0.55), g('cold', 30, 0.5, 8), g('monolith', 10, 2.6, 12)] },
    { name: 'The Storm Herald', groups: [g('storm', 1, 1), g('null', 40, 0.9, 6)] },

    { name: 'After the storm', groups: [g('ddos', 130, 0.15), g('drift', 20, 0.9, 6)] },
    { name: 'The chanting', groups: [g('noisy', 8, 3), g('leak', 32, 0.75, 1)] },
    { name: 'Mirror and shadow', groups: [pairs(26, 1)] },
    { name: 'Unseen', groups: [g('leak', 34, 0.75, 0, hidden)] },
    { name: 'The old quarry', groups: [g('monolith', 22, 1.5), g('noisy', 8, 3.4, 3)] },
    { name: 'The fen stirs', groups: [g('debt', 4, 7), g('zombie', 40, 0.65, 5)] },
    { name: 'One bad omen', groups: [g('cascade', 30, 0.95), g('ddos', 100, 0.15, 10)] },
    { name: 'Will-o\'-the-wisps', groups: [g('drift', 50, 0.5), g('cold', 50, 0.4, 8)] },
    { name: 'Iron collars', groups: [g('cold', 44, 0.5, 0, armored), g('flaky', 30, 0.6, 6)] },
    { name: 'Rot sets in', groups: [g('debt', 8, 5), g('noisy', 14, 2.6, 4), g('monolith', 12, 2.6, 8), g('kraken', 1, 1, 2, { only: 'hard' })] },

    { name: 'The plague year', groups: [g('ddos', 240, 0.1), pairs(40, 0.75, 6)] },
    { name: 'The mountain falls', groups: [g('cascade', 44, 0.75), g('noisy', 18, 1.7, 2)] },
    { name: 'It mends itself', groups: [g('monolith', 36, 1.1, 0, { traits: { regen: 8 } })] },
    { name: 'Shadows on the road', groups: [g('drift', 80, 0.4, 0, hidden)] },
    { name: 'The drowned march', groups: [g('debt', 14, 3.6), g('zombie', 80, 0.45, 6)] },
    { name: 'The whole quarry', groups: [g('monolith', 56, 0.8), g('noisy', 18, 2.2, 2)] },
    { name: 'Run them down', groups: [g('cold', 90, 0.3, 0, armored), g('cascade', 50, 0.6, 5)] },
    { name: 'Famine', groups: [g('debt', 20, 2.6), g('ddos', 260, 0.1, 12)] },
    { name: 'Everything at once', groups: [
      g('null', 20, 0.4), g('flaky', 20, 0.4, 5), g('leak', 20, 0.5, 10), g('ddos', 20, 0.2, 16), g('cold', 20, 0.4, 18), g('zombie', 20, 0.5, 23), pairs(20, 0.8, 28),
      g('drift', 20, 0.5, 38), g('cascade', 20, 0.8, 45), g('monolith', 20, 1.1, 54), g('noisy', 20, 1.1, 55), g('debt', 20, 1.8, 70),
    ] },
    { name: 'The Eclipse', groups: [g('outage', 1, 1), g('monolith', 16, 3, 20), g('noisy', 12, 4, 22), g('debt', 8, 6, 30), g('ddos', 200, 0.2, 48), g('kraken', 1, 1, 12, { only: 'hard' })] },
  ];

  // What of a wave marches on a difficulty.
  UK.waveGroups = (wave, difficulty) => wave.groups.filter((x) => !x.only || x.only === difficulty);
})(globalThis.UK = globalThis.UK || {});
