#!/bin/sh
# Loads the game in headless Chrome (muted, no keychain), saves a screenshot and prints anything the page complained about.
# usage: ./shot.sh out.png [hash] [WxH, default 1440x900] [dpr, default 1] [javascript to run first; UK.game is the game]
#   ./shot.sh /tmp/title.png
#   ./shot.sh /tmp/battle.png '#demo,seed=3' 1440x900 2 'const g=UK.game; for(let i=0;i<9000;i++){if(i%20===0)g.bot.act();g.sim.step()}'
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="${1:?usage: ./shot.sh out.png [hash] [WxH] [dpr] [js]}"; shift
exec node "$HERE/tests/shot.js" "$OUT" "$@"
