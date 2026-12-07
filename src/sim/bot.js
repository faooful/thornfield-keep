// A scripted player: places and upgrades from a fixed list as gold allows. Tests play through it, and so does
// index.html#demo. It sees nothing the player does not.
(function (UK) {
  'use strict';

  // Build orders by map, in order: [tower, x, y] builds one, ['up', x, y, path] upgrades the one standing there,
  // ['aim', x, y, mode] sets whom it shoots.
  UK.BOT_PLANS = {
    thornfield: [
      ['watchtower', 18, 14], ['watchtower', 16, 12], ['spire', 18, 12],
      ['up', 18, 14, 0], ['watchtower', 20, 11], ['trebuchet', 16, 10], ['up', 16, 12, 1], ['up', 18, 12, 2],
      ['trebuchet', 19, 11], ['up', 18, 14, 0], ['up', 20, 11, 0], ['spire', 11, 7], ['up', 18, 12, 2], ['up', 16, 10, 1],
      ['watchtower', 16, 7], ['up', 16, 10, 1], ['up', 19, 11, 0], ['up', 16, 7, 0], ['up', 19, 11, 0], ['up', 11, 7, 0],
      ['watchtower', 9, 6], ['up', 11, 7, 0], ['up', 16, 12, 1], ['up', 16, 7, 0], ['up', 9, 6, 2], ['up', 9, 6, 2],
      ['up', 16, 10, 1], ['up', 18, 12, 2], ['up', 18, 14, 0],
      // from here to wave 40: tier 4s round the crossroads, then a second line on the climb
      ['up', 19, 11, 0], ['trebuchet', 19, 12], ['up', 19, 12, 2], ['up', 19, 12, 2], ['up', 19, 12, 2], ['spire', 16, 14], ['up', 16, 14, 1], ['up', 16, 14, 1],
      ['up', 16, 10, 1], ['up', 18, 12, 2], ['up', 16, 14, 1], ['up', 18, 14, 0], ['trebuchet', 18, 16], ['up', 18, 16, 2], ['up', 18, 16, 2], ['up', 18, 16, 2],
      ['up', 11, 7, 0], ['up', 19, 12, 2], ['up', 11, 7, 0], ['up', 16, 12, 1], ['trebuchet', 16, 17], ['up', 16, 17, 2], ['up', 16, 17, 2], ['up', 18, 16, 1], ['up', 18, 16, 1], ['up', 16, 17, 2],
      ['up', 19, 11, 0], ['spire', 16, 8], ['up', 16, 8, 0], ['up', 16, 8, 0], ['up', 16, 8, 0], ['up', 16, 8, 0], ['up', 16, 14, 1], ['trebuchet', 12, 7], ['up', 12, 7, 1], ['up', 12, 7, 1], ['up', 12, 7, 1], ['up', 12, 7, 1],
      ['trebuchet', 18, 10], ['up', 18, 10, 2], ['up', 18, 10, 2], ['up', 18, 10, 2], ['up', 18, 10, 2], ['up', 16, 12, 1], ['up', 18, 16, 2], ['up', 16, 10, 2], ['up', 16, 10, 2], ['up', 19, 12, 0], ['up', 19, 12, 0],
    ],
  };

  // Hard brings the Kraken up the river at wave 30: the same start, then guns on both banks by the bridge before it comes.
  UK.BOT_PLANS['thornfield:hard'] = [
    ...UK.BOT_PLANS.thornfield.slice(0, 29),
    ['spire', 16, 14], ['up', 16, 14, 1], ['up', 16, 14, 1],
    ['trebuchet', 18, 16], ['aim', 18, 16, 'strong'], ['up', 18, 16, 2], ['up', 18, 16, 2], ['up', 18, 16, 2], ['up', 18, 16, 0], ['up', 18, 16, 0],
    ['trebuchet', 16, 17], ['aim', 16, 17, 'strong'], ['up', 16, 17, 2], ['up', 16, 17, 2], ['up', 16, 17, 2], ['up', 16, 17, 0], ['up', 16, 17, 0],
    ['trebuchet', 18, 20], ['aim', 18, 20, 'strong'], ['up', 18, 20, 2], ['up', 18, 20, 2], ['up', 18, 20, 2], ['up', 18, 20, 0], ['up', 18, 20, 0],
    ['up', 18, 12, 2], ['up', 18, 16, 2],
    ...UK.BOT_PLANS.thornfield.slice(29).filter(([what, x, y, p]) => !([16, 18].includes(x) && [14, 16, 17].includes(y) && !(x === 18 && y === 14)) && !(x === 18 && y === 12)),
  ];

  UK.Bot = class {
    constructor(sim, plan = UK.BOT_PLANS[`${sim.map.id}:${sim.difficulty}`] || UK.BOT_PLANS[sim.map.id]) { this.sim = sim; this.plan = plan; this.next = 0; this.stuck = null; }

    // Does everything it can afford right now, then starts the next wave if the field is clear.
    act() {
      const { sim } = this;
      while (this.next < this.plan.length) {
        const [what, x, y, path] = this.plan[this.next];
        if (what === 'aim') {
          const tower = sim.towers.find((t) => t.tx === x && t.ty === y);
          if (tower) sim.setTargeting(tower.id, path);
        } else if (what === 'up') {
          const tower = sim.towers.find((t) => t.tx === x && t.ty === y), why = tower ? sim.canUpgrade(tower, path) : 'missing';
          if (why === 'gold') break;
          if (why) this.stuck = `cannot upgrade ${x},${y} on path ${path}: ${why}`;
          else sim.upgrade(tower.id, path);
        } else {
          const why = sim.canPlace(what, x, y);
          if (why === 'gold') break;
          if (why) this.stuck = `cannot place ${what} at ${x},${y}: ${why}`;
          else sim.place(what, x, y);
        }
        this.next++;
      }
      if (sim.state === 'build') sim.startWave();
    }
  };
})(globalThis.UK = globalThis.UK || {});
