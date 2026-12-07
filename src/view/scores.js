// Scores: this browser's best per map and difficulty. Never changes the battle.
//
// Score: waves cleared x the difficulty's weight (Easy 1, Normal 2, Hard 3) x 100, plus the Morale left.
// Best: localStorage `thornfieldKeepBest`, { '<map>:<difficulty>': { score, label, at } }.
(function (UK) {
  'use strict';

  const BEST = 'thornfieldKeepBest';
  const WEIGHT = { easy: 1, normal: 2, hard: 3 };
  const MAPS = { thornfield: 'thornfield-hill' };     // the sim's map id -> the saved key's

  const read = (k) => { try { const o = JSON.parse(localStorage.getItem(k)); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  UK.scoreOf = (difficulty, cleared, morale) => cleared * (WEIGHT[difficulty] || 0) * 100 + Math.max(0, Math.round(morale));

  // A finished sim as a run: what is saved and shown.
  UK.runOf = (sim) => {
    const map = MAPS[sim.map.id] || String(sim.map.id), total = sim.waves.length;
    const cleared = sim.state === 'won' ? total : Math.max(0, sim.wave - 1), morale = Math.max(0, Math.round(sim.uptime));
    return {
      difficulty: sim.difficulty, board: `${map}:${sim.difficulty}`, title: `${sim.map.def.name} - ${sim.diff.name}`,
      score: UK.scoreOf(sim.difficulty, cleared, morale), label: `${cleared}/${total} waves · ${morale} Morale`,
    };
  };

  let result = null;

  UK.Scores = {
    best(board) { const b = read(BEST)?.[board]; return b && Number.isSafeInteger(b.score) ? b.score : 0; },
    start() { result = null; },
    // Called once when a run ends, won or lost.
    finish(sim) {
      if (result) return result;
      const run = result = UK.runOf(sim);
      if (run.score > UK.Scores.best(run.board)) write(BEST, { ...(read(BEST) || {}), [run.board]: { score: run.score, label: run.label, at: Date.now() } });
      return run;
    },
    settled: () => Promise.resolve(),
  };
})(globalThis.UK = globalThis.UK || {});
