// Towers as data. `base` holds the stats a tower starts with; each upgrade changes them with add, mul and set
// (see src/sim/stats.js for every stat and its default). Three paths of four tiers: A, B, C.
(function (UK) {
  'use strict';

  const up = (name, cost, text, change) => ({ name, cost, text, ...change });

  UK.TOWERS = {
    watchtower: {
      name: 'Watchtower', product: 'Archers', key: '1', cost: 200, size: 1,
      blurb: 'Archers who never sleep on watch. Cheap, quick, and good against a crowd of small trouble.',
      base: { attack: 'bolt', art: 'arrow', dtype: 'pierce', range: 3.4, rate: 1.1, dmg: 5, pierce: 2, speed: 13 },
      paths: [
        { name: 'Fletching', glyph: 'arrow', tiers: [
          up('Barbed Arrows', 120, '+3 damage.', { add: { dmg: 3 } }),
          up('Bodkin Points', 230, '+4 damage and arrows pass through one more enemy.', { add: { dmg: 4, pierce: 1 } }),
          up('Composite Volley', 780, 'Three archers shoot together, at up to three enemies. +2 damage.', { add: { shots: 2, dmg: 2 } }),
          up('Broadhead Bastion', 2700, 'Heavy broadhead arrows: double damage, and armor does not stop them. They pass through 2 more.', { mul: { dmg: 2 }, add: { pierce: 2 }, set: { dtype: 'heavy', art: 'broadhead' } }),
        ] },
        { name: 'Drill', glyph: 'glass', tiers: [
          up('Quick Draw', 140, 'Shoots 30% faster.', { mul: { rate: 1.3 } }),
          up('Steady Hands', 270, 'Shoots another 35% faster.', { mul: { rate: 1.35 } }),
          up('Longbowmen', 860, 'Shoots 60% faster. Arrows fly further, through one more enemy.', { mul: { rate: 1.6 }, add: { range: 0.4, pierce: 1 } }),
          up('Storm of Arrows', 3000, 'Doubles the rate of fire. +3 damage. Every arrow slows its target by 20%.', { mul: { rate: 2 }, add: { dmg: 3 }, set: { slow: 0.2, slowTime: 1, art: 'arrowRed' } }),
        ] },
        { name: 'Vigil', glyph: 'eye', tiers: [
          up('Taller Mast', 100, '+0.7 range.', { add: { range: 0.7 } }),
          up('Watch Lanterns', 220, 'Sees hidden enemies. +0.2 range.', { set: { detect: true }, add: { range: 0.2 } }),
          up('Hunter\'s Marks', 760, 'Marks what it hits: marked enemies take 25% more damage from everyone.', { set: { mark: 0.25, markTime: 3, art: 'arrowGold' } }),
          up('Watchful Crown', 2500, 'Reveals hidden enemies in range to every tower. Shoots 40% faster, and marks add 60% for 5 s. +0.8 range.', { set: { mark: 0.6, markTime: 5, reveal: true }, mul: { rate: 1.4 }, add: { range: 0.8 } }),
        ] },
      ],
    },

    trebuchet: {
      name: 'Trebuchet', product: 'Siegecraft', key: '2', cost: 450, size: 1,
      blurb: 'Measures the road twice, then lands a boulder on it. Slow, long reach, splash, breaks armor.',
      base: { attack: 'lob', art: 'boulder', dtype: 'blast', range: 5.6, minRange: 1.4, rate: 0.36, dmg: 22, splash: 1, speed: 6.5 },
      paths: [
        { name: 'Pitch and Flame', glyph: 'flame', tiers: [
          up('Heavier Stones', 240, '+10 damage.', { add: { dmg: 10 } }),
          up('Pitch and Flame', 420, 'Burning boulders: 8 fire damage a second for 3 s.', { set: { burn: 8, burnTime: 3 } }),
          up('Burning Ground', 1200, 'Leaves the ground burning for 4 s. +8 damage.', { set: { zone: 10, zoneTime: 4 }, add: { dmg: 8 } }),
          up('Dragonfire Pots', 3800, 'A wider, much hotter fire that keeps burning for 6 s. +20 damage.', { set: { zone: 34, zoneTime: 6, burn: 20 }, add: { splash: 0.4, dmg: 20 } }),
        ] },
        { name: 'Scatter', glyph: 'stones', tiers: [
          up('Wider Sling', 220, '+0.3 splash radius.', { add: { splash: 0.3 } }),
          up('Shatterstones', 460, 'The boulder breaks into 3 shards that land nearby.', { set: { shards: 3 } }),
          up('Hailstorm', 1250, '6 shards, and each one hits harder. +6 damage.', { set: { shards: 6, shardShare: 0.6 }, add: { dmg: 6 } }),
          up('Triple Arm', 4000, 'Throws three boulders at a time.', { add: { shots: 2 } }),
        ] },
        { name: 'Counterweight', glyph: 'gear', tiers: [
          up('Fast Winch', 230, 'Throws 25% faster.', { mul: { rate: 1.25 } }),
          up('Thunder Stones', 440, 'Stuns what it hits for 0.5 s.', { set: { stun: 0.5 } }),
          up('Wallbreaker', 1150, 'Cracks armor for 5 s. Throws 25% faster.', { set: { sunder: 5 }, mul: { rate: 1.25 } }),
          up('Mountainfall', 3600, 'Heavy boulders hurl enemies up to 1.6 tiles back. +60 damage.', { set: { knock: 1.6, dtype: 'heavy' }, add: { dmg: 60 } }),
        ] },
      ],
    },

    spire: {
      name: 'Arcane Spire', product: 'Sorcery', key: '3', cost: 400, size: 1,
      blurb: 'A wizard with a very tall hat. Homing bolts of magic, and nothing hides from it.',
      base: { attack: 'seek', art: 'orb', dtype: 'magic', range: 3.6, rate: 0.75, dmg: 12, speed: 7.5, detect: true },
      paths: [
        { name: 'Evocation', glyph: 'rune', tiers: [
          up('Searing Rune', 220, '+6 damage.', { add: { dmg: 6 } }),
          up('Chain Lightning', 420, 'The bolt jumps to 2 more enemies.', { set: { chain: 2 } }),
          up('Arc Storm', 1200, 'Jumps to 5 more enemies. Half again the damage.', { set: { chain: 5 }, mul: { dmg: 1.5 } }),
          up('Word of Unmaking', 4000, 'Triple damage, and anything left under 15% health is gone.', { mul: { dmg: 3 }, set: { execute: 0.15, art: 'orbVerdict' } }),
        ] },
        { name: 'Warding', glyph: 'shield', tiers: [
          up('Wide Ward', 180, '+0.7 range.', { add: { range: 0.7 } }),
          up('Seeing Ward', 360, 'Reveals hidden enemies in range to every tower.', { set: { reveal: true } }),
          up('Haste Ward', 1100, 'Towers in range fire 15% faster.', { set: { auraRate: 0.15 } }),
          up('Citadel of Wards', 3600, 'Towers in range fire 30% faster; enemies in range walk 20% slower. +0.5 range.', { set: { auraRate: 0.3, auraSlow: 0.2 }, add: { range: 0.5 } }),
        ] },
        { name: 'Binding', glyph: 'lock', tiers: [
          up('Slow Hex', 200, 'Slows what it hits by 25% for 1.5 s.', { set: { slow: 0.25, slowTime: 1.5 } }),
          up('Withering Sigil', 380, 'Slows by 35% for 2.5 s and stops regeneration.', { set: { slow: 0.35, slowTime: 2.5, curse: 2.5 } }),
          up('Stone Grasp', 1150, 'Holds what it hits still for 0.7 s. Casts 30% faster.', { set: { stun: 0.7 }, mul: { rate: 1.3 } }),
          up('Great Binding', 3700, 'Every bolt bursts, holding everything near its target. 60% more damage.', { set: { splash: 1.1, stun: 0.9, art: 'orbLock' }, mul: { dmg: 1.6 } }),
        ] },
      ],
    },
    barracks: {
      name: 'Barracks', product: 'Spearmen', key: '4', cost: 280, size: 1,
      blurb: 'Three spears to a barracks. Spearmen stand on the road and hold whatever meets them.',
      base: { attack: 'men', dtype: 'pierce', range: 2.2, rate: 1, dmg: 6, men: 3, manHp: 60, respawn: 8 },
      paths: [
        { name: 'Muster', glyph: 'spears', tiers: [
          up('Second Shift', 160, 'A fourth spearman.', { add: { men: 1 } }),
          up('Muster', 320, 'Six spearmen.', { add: { men: 2 } }),
          up('Captain of the Guard', 980, 'A captain with 400 health joins them. He holds three enemies at once and hits three times as hard.', { set: { captain: 400 } }),
          up('Call to Arms', 3300, 'Three times the damage. Another spearman joins for every 8 pops near the rally point, up to ten, until the wave ends.', { mul: { dmg: 3 }, set: { grow: 8, growMax: 10 } }),
        ] },
        { name: 'Armory', glyph: 'plug', tiers: [
          up('Padded Jacks', 150, '+40 health each.', { add: { manHp: 40 } }),
          up('Barbed Spears', 300, '+6 damage, and hits mark for 15% for 2 s.', { add: { dmg: 6 }, set: { mark: 0.15, markTime: 2 } }),
          up('Iron Pikes', 940, 'Spears count as heavy damage. +6 damage.', { set: { dtype: 'heavy' }, add: { dmg: 6 } }),
          up('Knight Vanguard', 3400, 'Armored knights: 300 health, and 40 heavy damage a second.', { set: { manHp: 300, dmg: 40, knights: true } }),
        ] },
        { name: 'Command', glyph: 'banner', tiers: [
          up('Quick Muster', 140, 'Back on the road in 5 s.', { set: { respawn: 5 } }),
          up('Signal Flags', 280, 'Rally point anywhere within 4 tiles.', { set: { range: 4 } }),
          up('Scout Squad', 900, 'Two scouts join. They see hidden enemies and reveal them to every tower.', { set: { scouts: 2, detect: true } }),
          up('Lord Marshal', 3000, 'Every Barracks on the map gets its men back at once when a wave starts, with 50% more health and 50% more damage.', { set: { fleet: 0.5 } }),
        ] },
      ],
    },

    mill: {
      name: 'Timber Mill', product: 'Milling', key: '5', cost: 300, size: 1,
      blurb: 'Grinds raiders into gold. Its chaff gets in their eyes and slows them down.',
      base: { attack: 'mill', dtype: 'blast', range: 3, dmg: 0, goldBoost: 0.15, auraSlow: 0.1 },
      paths: [
        { name: 'Toll', glyph: 'coins', tiers: [
          up('Toll Gate', 180, 'Pops in range pay 25% more.', { set: { goldBoost: 0.25 } }),
          up('Millstones', 380, 'Pops in range pay 40% more.', { set: { goldBoost: 0.4 } }),
          up('Sifting Screens', 1000, 'Strips shields and regeneration in range. Pops pay 60% more.', { set: { strip: true, goldBoost: 0.6 } }),
          up('Golden Wheel', 3200, 'Pops in range pay double.', { set: { goldBoost: 1 } }),
        ] },
        { name: 'Millpond', glyph: 'wave', tiers: [
          up('Sluice Gate', 170, 'Slow rises to 18%.', { set: { auraSlow: 0.18 } }),
          up('Floodgate', 340, 'Slow rises to 26%. +0.6 range.', { set: { auraSlow: 0.26 }, add: { range: 0.6 } }),
          up('Miller\'s Lore', 980, 'An enemy type that has died 20 times in range takes 20% more damage here.', { set: { pattern: 0.2, patternAfter: 20 } }),
          up('Millrace', 3000, 'A flood of logs down the road every 12 s: 140 blast damage, pushes back 1 tile.', { set: { flood: 140, floodEvery: 12, knock: 1 } }),
        ] },
        { name: 'Granary', glyph: 'chest', tiers: [
          up('Grain Store', 200, '+40 gold when a wave is cleared.', { set: { waveGold: 40 } }),
          up('Harvest Fair', 420, '+90 gold when a wave is cleared.', { set: { waveGold: 90 } }),
          up('Strongroom', 1300, '+220 gold when a wave is cleared.', { set: { waveGold: 220 } }),
          up('Royal Treasury', 3800, '+500 gold a wave, and 1% of the gold you hold, up to 200.', { set: { waveGold: 500, interest: 0.01, interestMax: 200 } }),
        ] },
      ],
    },

    ballista: {
      name: 'Ballista', product: 'Engineering', key: '6', cost: 520, size: 1,
      blurb: 'Sighted down the whole road. One heavy bolt through everything in its line.',
      base: { attack: 'bolt', art: 'bolt', dtype: 'pierce', range: 6, minRange: 1, rate: 1 / 2.2, dmg: 30, pierce: 6, speed: 16, overfly: 3, width: 0.06, turn: 2.6 },
      paths: [
        { name: 'Bolts', glyph: 'bolt', tiers: [
          up('Iron Tip', 240, '+14 damage.', { add: { dmg: 14 } }),
          up('Skewer Bolt', 460, 'Does 20% more to each enemy after the first, up to double.', { set: { ramp: 0.2 } }),
          up('Shieldbreaker', 1250, 'Counts as heavy damage, and sunders armor for 3 s.', { set: { dtype: 'heavy', sunder: 3, art: 'boltHeavy' } }),
          up('Dragonslayer', 4200, '200 more damage. Every tenth bolt cannot be stopped by anything.', { add: { dmg: 200 }, set: { golden: 10, art: 'boltGold' } }),
        ] },
        { name: 'Rails', glyph: 'rail', tiers: [
          up('Long Shaft', 220, 'Passes through 10.', { set: { pierce: 10 } }),
          up('Wide Bolt', 430, 'The bolt is 0.3 tiles wider.', { add: { width: 0.3 } }),
          up('Triple Rail', 1200, 'Three bolts, side by side.', { set: { abreast: 3 } }),
          up('Road Runner', 4000, 'Every bolt runs the whole road, to the breach and back.', { set: { runs: true } }),
        ] },
        { name: 'Windlass', glyph: 'gear', tiers: [
          up('Ratchet Crank', 230, 'Shoots 25% faster.', { mul: { rate: 1.25 } }),
          up('High Mount', 440, '+1.5 range.', { add: { range: 1.5 } }),
          up('Twin Mount', 1200, 'Two ballistas on one mount: twice the rate.', { mul: { rate: 2, turn: 1.5 } }),
          up('Gatekeeper', 3900, 'Shoots twice as fast. For 6 s after any leak, four times faster still.', { mul: { rate: 2 }, set: { rage: 4, rageTime: 6 } }),
        ] },
      ],
    },

    kennel: {
      name: 'Hound Kennel', product: 'Hounds', key: '7', cost: 600, size: 1,
      blurb: 'Good dogs. They leave the kennel, find what is wrong and hold on to it. Nobody has to tell them anything.',
      base: { attack: 'dogs', dtype: 'heavy', range: 4.5, rate: 2, dmg: 8, dogs: 2, dogSpeed: 3 },
      paths: [
        { name: 'Wallbreaker', glyph: 'fang', tiers: [
          up('Sharper Nose', 260, '+4 damage.', { add: { dmg: 4 } }),
          up('Savage Bite', 520, 'A bite also hurts everything of that kind within 1 tile for half.', { set: { kin: 0.5 } }),
          up('Scent of Gold', 1400, 'Dogs go for whatever is carrying the most: damage rises 10% for each point of Morale it would cost, up to double.', { set: { hunt: 0.1 } }),
          up('Alpha', 4500, 'One great hound leads: 120 heavy damage a bite, and drags its prey back 0.6 tiles a second.', { add: { dogs: -1 }, set: { alpha: 120, drag: 0.6 } }),
        ] },
        { name: 'Pack', glyph: 'paw', tiers: [
          up('Third Dog', 300, 'One more dog.', { add: { dogs: 1 } }),
          up('Off the Leash', 480, '+1.5 range.', { add: { range: 1.5 } }),
          up('Pack of Six', 1500, 'Three more dogs.', { add: { dogs: 3 } }),
          up('The Whole Litter', 4600, 'Six more dogs, and they hunt the whole map.', { add: { dogs: 6 }, set: { everywhere: true } }),
        ] },
        { name: 'Tracking', glyph: 'eye', tiers: [
          up('Fetch', 220, 'Dogs run 30% faster.', { mul: { dogSpeed: 1.3 } }),
          up('Bloodhound', 460, 'Dogs see hidden enemies and reveal them.', { set: { detect: true, revealTime: 2 } }),
          up('Baying Call', 1250, 'Dogs mark: +25% damage from everyone for 3 s.', { set: { mark: 0.25, markTime: 3 } }),
          up('Hound of the Hunt', 4200, 'Finds the strongest enemy on the map and halves its armor, regeneration and speed. Bites twice as hard.', { set: { prime: true }, mul: { dmg: 2 } }),
        ] },
      ],
    },

    bell: {
      name: 'Bell Tower', product: 'Bells', key: '8', cost: 480, size: 1,
      blurb: 'Rings for every soul in the valley. Slows and reveals what is in earshot, and its neighbours listen.',
      base: { attack: 'toll', dtype: 'magic', range: 3, rate: 0.25, dmg: 0, slow: 0.2, slowTime: 2, revealTime: 3 },
      paths: [
        { name: 'Peal', glyph: 'bell', tiers: [
          up('Heavier Clapper', 200, 'Slow rises to 28%.', { set: { slow: 0.28 } }),
          up('Long Peal', 400, 'Slow lasts 3.2 s.', { set: { slowTime: 3.2 } }),
          up('Shockwave', 1150, 'Each toll pushes enemies back 0.5 tiles.', { set: { knock: 0.5 } }),
          up('Ceaseless Peal', 3500, 'Tolls twice as often, and slows by 45%.', { mul: { rate: 2 }, set: { slow: 0.45 } }),
        ] },
        { name: 'Chorus', glyph: 'replay', tiers: [
          up('Clearer Tone', 190, '+0.8 range.', { add: { range: 0.8 } }),
          up('Watchfire', 380, 'Towers in range gain +0.4 range.', { set: { auraRange: 0.4 } }),
          up('Chorus', 1200, 'Towers in range shoot again at once when the bell tolls.', { set: { echo: true } }),
          up('Bells of the Realm', 3600, 'Towers in range fire 35% faster and see hidden enemies.', { set: { auraRate: 0.35, auraDetect: true } }),
        ] },
        { name: 'Knell', glyph: 'crack', tiers: [
          up('Dread Toll', 210, 'Revealed enemies also take 10% more damage.', { set: { mark: 0.1, markTime: 3 } }),
          up('Stunning Clang', 420, 'Each toll stuns for 0.3 s.', { set: { stun: 0.3 } }),
          up('Thunder Knell', 1150, 'Each toll deals 240 magic damage, shared out among those in range.', { set: { share: 240 } }),
          up('Doom Bell', 3800, 'Tolls deal 600. Anything that dies within 2 s of a toll bursts for 30% of its health.', { set: { share: 600, crash: 0.3, crashTime: 2 } }),
        ] },
      ],
    },
  };
})(globalThis.UK = globalThis.UK || {});
