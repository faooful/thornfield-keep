// Maps as data. `ground` and `levels` are one character per tile, row by row (row = y, column = x).
//   ground: . grass   : meadow   s tilled field   c cobbles   ^ bare rock   f forest (blocked)   ~ water   k keep (blocked)
//   levels: height, 0 to 9; a change between neighbours is a cliff, and roads cut a ramp through it.
// A road is named segments of tiles; a route is the list of segments an enemy walks, first to last. `outside` says what
// lies past the edge of the map (scenery only). `props` are placed by hand; forest tiles grow their own trees.
(function (UK) {
  'use strict';

  UK.MAPS = {
    thornfield: {
      name: 'Thornfield Hill',
      blurb: 'One road up, one keep on top, and a fork around the mill pond.',
      levelHeight: 0.62,
      ground: [
        'ffff^^^^f::::..ffffff^^f',
        'f^^^^^^f:......:...fff^f',
        'f^kkkkk.:...........:.ff',
        '^^kkkkkcc.:.........::.f',
        '^^kkkkkcccc....f.......f',
        '^^kkkkkcccc....:...:...f',
        '^.kkkkkcc..............f',
        'f:..cc....::.....:ss...f',
        'f^.......:.......sss...^',
        'ff.:.............sss...f',
        'ff:....:....:.........:f',
        'fff..................:ff',
        'ff:..ff..........:.....f',
        'f...fff...............^f',
        'f:..ff......::.....ff..f',
        'f.........~~~:.....fff.f',
        'f..:.....~~~~~......f..f',
        'f........~~~~~~........~',
        '...ss....~~~~~~~~~~~~~~~',
        '..........~~~~..........',
        'f.sss..:...::......:..:f',
        'f.sss.............:..fff',
        'f:..................ffff',
        'ff....f::..fff:...ffffff',
      ],
      levels: [
        '333333333222221111111122',
        '333333333222221111111112',
        '333333333222221111111112',
        '333333333222221111111111',
        '333333333222221111111111',
        '333333333222222111111111',
        '333333333222222111111111',
        '333333333222222111111111',
        '333333332222222111111111',
        '333322222222222211111111',
        '222222222222222111111111',
        '222222222222211111111111',
        '111111111111110000000000',
        '111111111111100000000000',
        '111111111111000000000000',
        '111111111000000000000000',
        '111111000000000000000000',
        '111000000000000000000000',
        '000000000000000000000000',
        '000000000000000000000000',
        '000000000000000000000000',
        '000000000000000000000000',
        '000000000000000000000000',
        '000000000000000000000000',
      ],
      outside: (x, y) => {
        const coast = 25.4 + Math.sin(y * 0.55) * 0.9 + Math.sin(y * 1.7 + 1) * 0.35;
        if (y > 4 + Math.sin(x) && x >= coast) return { kind: '~', level: 0 };
        if (x >= 24) return { kind: y > 5 ? (x > coast - 0.8 ? '^' : '.') : 'f', level: y < 10 ? 1 : 0 };
        if (y < 0 || x < 0) {
          const far = Math.max(-x, -y);
          if (x < 0 && y > 12) return { kind: 'f', level: y > 16 ? 0 : 1 };
          return { kind: far > 2 ? '^' : 'f', level: 3 + (far > 2 ? Math.min(5, Math.floor((far - 1) / 1.6)) : 0), mountain: far > 2 };
        }
        return { kind: 'f', level: 0 };
      },
      segments: {
        approach: [[3, 29], [3, 19], [8, 19]],
        north: [[8, 19], [8, 13], [17, 13]],
        south: [[8, 19], [8, 22], [17, 22], [17, 13]],
        climb: [[17, 13], [21, 13], [21, 6], [15, 6], [15, 9], [10, 9], [10, 5], [6.4, 5]],
      },
      routes: [['approach', 'north', 'climb'], ['approach', 'south', 'climb']],
      spawn: [3, 24],
      // where the Kraken swims, and which route (and how far along it, by the spot it lies nearest) its arms lie across
      kraken: { path: [[29, 20.2], [26, 19.2], [23, 18.6], [19.6, 18.55]], route: 1, arms: [[17.5, 16.3], [17.5, 17.4], [17.5, 19.7], [17.5, 20.8]] },
      keep: [4, 4],
      waterLevel: -0.2,
      props: [
        { kind: 'bridge', x: 17, y: 18, rot: 1 },
        { kind: 'breach', x: 3.5, y: 24.4 },
        { kind: 'mill', x: 12.2, y: 14.2 },
        { kind: 'ruin', x: 13.4, y: 10.5 }, { kind: 'column', x: 14.5, y: 11.5 }, { kind: 'column', x: 12.5, y: 11.4 },
        { kind: 'shrine', x: 18.5, y: 9.6 }, { kind: 'banner', x: 8.5, y: 3.5 }, { kind: 'banner', x: 8.5, y: 6.5 },
        { kind: 'banner', x: 15.5, y: 14.5 }, { kind: 'milestone', x: 6.5, y: 17.5 }, { kind: 'milestone', x: 20.4, y: 14.4 },
        { kind: 'tent', x: 1.6, y: 13.4 }, { kind: 'tent', x: 2.6, y: 15 }, { kind: 'cart', x: 5.2, y: 20.8 },
        { kind: 'hay', x: 2.2, y: 20.3 }, { kind: 'hay', x: 3.2, y: 21.6 }, { kind: 'hay', x: 18.2, y: 8.2 }, { kind: 'hay', x: 17.1, y: 8.9 },
        { kind: 'house', x: 11.2, y: 2.2 }, { kind: 'house', x: 13, y: 1.6, rot: 1 }, { kind: 'well', x: 9.1, y: 2.2 },
        { kind: 'barrels', x: 8.4, y: 7.4 }, { kind: 'stump', x: 6.4, y: 13.6 }, { kind: 'stump', x: 19.2, y: 16.2 },
        { kind: 'boat', x: 10.6, y: 17.6 }, { kind: 'reeds', x: 9.2, y: 18.6 }, { kind: 'reeds', x: 13.8, y: 15.8 }, { kind: 'reeds', x: 14.8, y: 17.1 },
        { kind: 'rock', x: 22, y: 8 }, { kind: 'rock', x: 1.1, y: 10.2 }, { kind: 'rock', x: 15.9, y: 15.6 }, { kind: 'rock', x: 5.1, y: 16.2 },
        { kind: 'fence', x: 1.4, y: 19.2, rot: 0, n: 3 }, { kind: 'fence', x: 16.2, y: 7.1, rot: 0, n: 3 },
      ],
    },
  };
})(globalThis.UK = globalThis.UK || {});
