# Thornfield Keep

A tower defense game printed in two inks. Thornfield Keep sits on a hill at the edge of the realm, and raiders march up the road to take it. Raise towers beside the road, upgrade them, and keep your Morale above zero for forty waves.

Open `index.html` in a browser: no build, install or connection is needed. Everything, including the art and the lettering, is drawn by code.

One map (Thornfield Hill), eight towers with three upgrade paths each, twelve kinds of raider, three bosses and forty waves.

## Controls

| Key or mouse | Action |
| --- | --- |
| 1 to 8, or the ledger | Choose a tower to build, then click open ground (Shift-click keeps building). The ring shows its reach |
| Click a tower | Open its charter |
| Z, X, C | Upgrade the chosen tower along its first, second or third path |
| Hover an upgrade | The ring shows the reach it would give |
| T | Change who it aims at: first, last, strong or close |
| R, or Rally | Barracks only: click the road where the spearmen should stand |
| Delete | Sell it |
| Space | Sound the horn: the next wave marches. Calling it early pays a gold for each second not waited |
| F | Speed: 1×, 2×, 3× |
| P | Pause |
| Esc, or right-click | Put down what you hold; with nothing held, Esc pauses |
| Drag, W A S D or arrows | Look around |
| Wheel, + and −, or pinch | Zoom |

## Rules

- **Morale** is what you defend. A raider that reaches the gate costs its rank and the rank of everything still inside it.
- **Gold** comes from felling raiders and from clearing a wave (70, plus 10 for each wave so far). Selling a tower returns 70% of what you spent on it.
- A tower takes one open tile: not a road, water, woods or ruins.
- Each tower has **three paths of four tiers**. One path can reach tier 4 and one other tier 2. The third then stays shut, and the charter shows it locked with the reason.

| Difficulty | Morale | Gold | Raiders | Prices |
| --- | --- | --- | --- | --- |
| Easy | 150 | 800 | 15% less health, 5% slower | 10% off |
| Normal | 100 | 700 | as they come | as marked |
| Hard | 50 | 650 | 20% more health, 8% faster | 10% more |

| Tower | Gold | What it does |
| --- | --- | --- |
| 1 Watchtower | 200 | Quick arrows that pass through to a second enemy. Weak against armor |
| 2 Trebuchet | 450 | Slow boulders, long reach, splash. Breaks armor, but cannot hit what stands close |
| 3 Arcane Spire | 400 | Homing magic that sees hidden enemies |
| 4 Barracks | 280 | Spearmen stand on the road and hold what meets them. Fallen ones come back |
| 5 Timber Mill | 300 | Pays extra for raiders felled in range, and slows what wades past. Some paths pay each wave |
| 6 Ballista | 520 | Long bolts that run through a whole line. Turns slowly |
| 7 Hound Kennel | 600 | Hounds who hunt on their own, bite and come home |
| 8 Bell Tower | 480 | Each toll slows and reveals what hears it, and helps the towers nearby |

| Raider | What to know |
| --- | --- |
| Imp | Small, and comes in crowds |
| Wisp | Hidden: only a tower that can see it will aim at it. Holds an Imp |
| Ooze | Heals when left alone, and splits into two Imps |
| Stone Golem | Armored: arrows do a tenth, magic half, blast and heavy all of it. Holds two Oozes |
| Dire Hound | Half again as fast until something hits it |
| Rat Swarm | One rat is nothing; they come by the hundred |
| Risen Dead | Falls, then gets up once with half its health. A ring on the ground fills while it lies there |
| Twin Wraith | Comes in pairs. Finish both within three seconds or the first gets up again |
| Blink Imp | Slips a tile ahead every few seconds; a gold ring under it fills first. Holds a Wisp |
| Mud Colossus | Comes apart into three Mudmen, and each of those into two Mudlings |
| Warding Shaman | Shields the enemies around it; the shield takes the blow first |
| Bog Behemoth | Slow and huge, and grows harder to kill every second it lives. Holds four Risen Dead |

| Boss | Wave | What to know |
| --- | --- | --- |
| The Storm Herald | 20 | Silences the nearest tower every 10 s and sheds Imps. Parts in two at half health, one half to each road |
| Kraken of the Deep | 30 and 40, Hard only | Lies across the road; its arms shelter what is behind them, and the head can only be hurt once two arms are down |
| The Eclipse | 40 | Puts out the sun around it, then raises armor only blast and heavy crack, then runs for the gate |

Waves can also give a raider a trait it does not usually have (armored hounds, regenerating golems, hidden oozes); its picture carries the mark. The dispatch at the foot shows what the next wave brings and, while a wave is out, the one after it. A boss on the field has its bar at the top, with notches where its phases begin.

**Score** (shown at the end, won or lost): waves cleared × 100 × the difficulty (Easy 1, Normal 2, Hard 3), plus the Morale left. Your best on each difficulty stays in the browser.

Add `#seed=7` to the address to fix the battle's dice, `#demo` to watch the scripted player, and `#difficulty=easy` (or `hard`) to start there; join them with commas (`#seed=7,demo`).

## Files and checks

`src/data/` holds the numbers, `src/sim/` the battle (headless and deterministic), `src/art/` the code that draws every picture, and `src/view/` the page. There is no build step: `index.html` loads the scripts in order.

```sh
node --test tests/engine.test.js tests/data.test.js tests/horde.test.js tests/autoplay.test.js tests/towers.test.js
node tests/page.test.js                  # in headless Chrome, muted: flow, towers, auto, fps, steady, pan, zoom, movers
node tests/shots.js /tmp/shots           # pictures: title, battle, charter, close and more
node tests/shots.js /tmp/shots tiers     # each tower's three tier 4s
node tests/audit.js /tmp/shots/*.png     # every picture in two inks, paper and ink
```
