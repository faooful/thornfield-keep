// What a tower can do, and how upgrades change it.
(function (UK) {
  'use strict';

  // Every stat a tower may have. An upgrade that names anything else is a typo, and tests/data.test.js fails on it.
  const DEFAULTS = {
    attack: 'bolt',   // bolt: flies straight, pierces. lob: arcs to a spot, splashes. seek: follows its target.
                      // men, dogs, mill, toll: not a shot but a power, see src/sim/powers.js
    art: 'arrow', dtype: 'pierce',
    range: 3, minRange: 0, rate: 1, dmg: 1, shots: 1, pierce: 1, splash: 0, speed: 10,
    detect: false,    // may target hidden enemies
    reveal: false,    // hidden enemies in range can be targeted by every tower
    slow: 0, slowTime: 0, stun: 0, burn: 0, burnTime: 0, mark: 0, markTime: 0, sunder: 0, curse: 0,
    zone: 0, zoneTime: 0, shards: 0, shardShare: 0.4, chain: 0, execute: 0, knock: 0,
    auraRate: 0, auraSlow: 0,
    auraRange: 0, auraDetect: false,                  // towers in range reach further, see hidden
    // bolts: extra damage for each enemy after the first, half-width, how far past its range it flies, how many side by side,
    // every nth cannot be stopped, runs along the road, how fast the mount turns (radians a second, 0: at once)
    ramp: 0, width: 0, overfly: 0.9, abreast: 1, golden: 0, runs: false, turn: 0,
    rage: 0, rageTime: 0,                             // this many times the rate, for so long after a leak
    // men: how many, their health, seconds to come back, scouts, a captain's health, pops for one more man and the most men,
    // how much stronger every Barracks on the map is
    men: 0, manHp: 0, respawn: 8, knights: false, scouts: 0, captain: 0, grow: 0, growMax: 0, fleet: 0,
    // dogs: how many, how fast, share of a bite that others of its kind feel, extra damage for each point of Morale a leak would cost,
    // the great hound's bite, how fast prey is dragged back, weakens the strongest, hunts the whole map
    dogs: 0, dogSpeed: 3, kin: 0, hunt: 0, alpha: 0, drag: 0, prime: false, everywhere: false,
    // mill: extra gold for pops in range, gold a wave, share of the gold held and its limit, stops shields and regeneration,
    // extra damage to a type that died so many times, a flood's damage and the seconds between floods
    goldBoost: 0, waveGold: 0, interest: 0, interestMax: 0, strip: false, pattern: 0, patternAfter: 0, flood: 0, floodEvery: 12,
    // toll: how long it reveals (dogs too), neighbours shoot again, damage shared out, what dies within crashTime bursts
    revealTime: 0, echo: false, share: 0, crash: 0, crashTime: 0,
  };
  UK.STAT_DEFAULTS = DEFAULTS;

  UK.towerStats = (type, tiers) => {
    const def = UK.TOWERS[type], s = { ...DEFAULTS, ...def.base };
    def.paths.forEach((path, p) => {
      for (let t = 0; t < tiers[p]; t++) {
        const u = path.tiers[t];
        for (const k in u.add) s[k] += u.add[k];
        for (const k in u.mul) s[k] *= u.mul[k];
        for (const k in u.set) s[k] = u.set[k];
      }
    });
    return s;
  };

  // The highest tier a path can still reach.
  UK.pathLimit = (tiers, path) => {
    const others = tiers.filter((t, p) => p !== path);
    if (!tiers[path] && others.every((t) => t > 0)) return 0;
    return others.some((t) => t > 2) ? 2 : 4;
  };

  // One path may reach tier 4 and one other tier 2. The third stays shut. Returns '' when allowed, or the reason.
  UK.upgradeBlock = (tiers, path) => {
    if (tiers[path] >= 4) return 'max';
    const next = tiers.slice();
    next[path]++;
    if (next.filter((t) => t > 0).length > 2) return 'third';
    if (next.filter((t) => t > 2).length > 1) return 'second';
    return '';
  };
})(globalThis.UK = globalThis.UK || {});
