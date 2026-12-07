// Enemies as data. hp is one layer; pops lists what comes out when that layer is gone. rank is the Morale a leak costs,
// for this layer and everything still inside it is added up by UK.leakCost. traits are wired in src/sim/traits.js, and those
// of the bosses in src/sim/bosses.js. layer: only ever comes out of something else. boss: a name on the bar at the top; a
// boss that leaks ends the run, and pushes, executions and holds do nothing to it. hover: how high it floats, in tiles.
(function (UK) {
  'use strict';

  UK.ENEMIES = {
    null: {
      name: 'Imp', epithet: 'imp', hp: 10, speed: 1.15, rank: 1, gold: 7, size: 0.3, traits: {}, pops: [],
      blurb: 'Small, spiteful, and never alone. Comes in crowds.',
    },
    flaky: {
      name: 'Wisp', epithet: 'wisp', hp: 16, speed: 1.3, rank: 1, gold: 8, size: 0.3, traits: { hidden: true }, pops: [['null', 1]], hover: 0.35,
      blurb: 'Gone when you look at it. Hidden: only a tower that can detect will shoot it.',
    },
    leak: {
      name: 'Ooze', epithet: 'ooze', hp: 46, speed: 0.8, rank: 2, gold: 12, size: 0.42, traits: { regen: 5, splitting: true }, pops: [['null', 2]],
      blurb: 'Grows back when left alone. Splits into whatever it swallowed.',
    },
    monolith: {
      name: 'Stone Golem', epithet: 'golem', hp: 190, speed: 0.55, rank: 6, gold: 40, size: 0.6, traits: { armored: true }, pops: [['leak', 2]],
      blurb: 'Nobody knows what is inside. Armored: only heavy and blast damage land in full.',
    },
    cold: {
      name: 'Dire Hound', epithet: 'hound', hp: 22, speed: 1.5, rank: 2, gold: 9, size: 0.4, traits: { fast: true }, pops: [],
      blurb: 'Sleeps until it scents you, then never stops. Half again as fast until something hits it.',
    },
    ddos: {
      name: 'Rat Swarm', epithet: 'swarm rat', hp: 5, speed: 1.6, rank: 1, gold: 2, size: 0.22, traits: {}, pops: [],
      blurb: 'One rat is nothing. There is never one rat.',
    },
    zombie: {
      name: 'Risen Dead', epithet: '', hp: 40, speed: 0.75, rank: 2, gold: 12, size: 0.34, traits: { revives: 2 }, pops: [],
      blurb: 'Already dead, and stubborn about it. Gets up once, with half its health.',
    },
    race: {
      name: 'Twin Wraith', epithet: 'twin', hp: 55, speed: 1, rank: 3, gold: 14, size: 0.36, traits: { twin: 3 }, pops: [],
      blurb: 'Two of them, sharing one soul. Finish both within three seconds or the first gets up again.',
    },
    drift: {
      name: 'Blink Imp', epithet: 'imp', hp: 60, speed: 0.9, rank: 3, gold: 15, size: 0.34, traits: { blinks: 1.2 }, pops: [['flaky', 1]],
      blurb: 'Never quite where you left it. Gathers itself, then slips further up the road.',
    },
    cascade: {
      name: 'Mud Colossus', epithet: '', hp: 90, speed: 0.8, rank: 4, gold: 18, size: 0.52, traits: { splitting: true }, pops: [['failing', 3]],
      blurb: 'It starts as one. Comes apart into three, and each of those into two.',
    },
    failing: {
      name: 'Mudman', epithet: '', layer: true, hp: 35, speed: 1, rank: 1, gold: 6, size: 0.36, traits: { splitting: true }, pops: [['failed', 2]],
      blurb: 'Still coming.',
    },
    failed: {
      name: 'Mudling', epithet: '', layer: true, hp: 12, speed: 1.25, rank: 1, gold: 2, size: 0.24, traits: {}, pops: [],
      blurb: 'Splat.',
    },
    noisy: {
      name: 'Warding Shaman', epithet: '', hp: 120, speed: 0.7, rank: 5, gold: 26, size: 0.5, traits: { shields: { amount: 15, every: 4, reach: 1.8 } }, pops: [['null', 2]],
      blurb: 'Chants a ward over everyone near it, and they take cover behind it.',
    },
    debt: {
      name: 'Bog Behemoth', epithet: 'crawler', hp: 900, speed: 0.32, rank: 18, gold: 120, size: 0.8, traits: { interest: { rate: 0.01, cap: 2 } }, pops: [['zombie', 4]],
      blurb: 'Slow, vast and festering. Every second it lives it is harder to bring down.',
    },

    storm: {
      name: 'The Storm Herald', epithet: '', boss: 'storm', hp: 4200, speed: 0.42, rank: 60, gold: 600, size: 1.1, hover: 0.9, traits: { boss: true, splitting: true, pagers: { every: 10, silence: 4, drops: 6 } }, pops: [['flaky', 12]],
      blurb: 'A thunderhead with a grudge. Silences towers, sheds Imps, and parts in two at half health.',
    },
    squall: {
      name: 'The Storm Herald', epithet: '', boss: 'storm', layer: true, hp: 1050, speed: 0.42, rank: 30, gold: 300, size: 0.8, hover: 0.8, traits: { boss: true, splitting: true, pagers: { every: 10, silence: 4, drops: 3 } }, pops: [['flaky', 6]],
      blurb: 'Half the storm, on its own road.',
    },
    outage: {
      name: 'The Eclipse', epithet: '', boss: 'outage', hp: 26000, speed: 0.3, rank: 100, gold: 2500, size: 1.3, traits: { boss: true, outage: true }, pops: [],
      blurb: 'A keep that walks, with every window dark. Puts out the lights, then raises its armor, then runs.',
    },
    kraken: {
      name: 'Kraken of the Deep', epithet: '', boss: 'kraken', hp: 7500, speed: 0.35, rank: 100, gold: 1500, size: 1.2, traits: { boss: true, interest: { rate: 0.01, cap: 1.5 }, kraken: true }, pops: [['debt', 2]],
      blurb: 'Something old that came up the river. Cannot be hurt until two of its arms are down.',
    },
    tentacle: {
      name: 'Kraken arm', epithet: '', boss: 'kraken', layer: true, hp: 1800, speed: 0, rank: 0, gold: 150, size: 0.8, traits: { boss: true, rooted: true }, pops: [],
      blurb: 'Lies across the road and shelters what is behind it.',
    },
  };

  UK.leakCost = (type) => {
    const def = UK.ENEMIES[type];
    return def.pops.reduce((sum, [child, n]) => sum + UK.leakCost(child) * n, def.rank);
  };
})(globalThis.UK = globalThis.UK || {});
