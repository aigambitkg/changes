/* Balance-Test: Wie oft gewinnen verschiedene Spielweisen? Für jedes Szenario.
 * klug  : Maßnahmen passend zur größten Hürde (Bot mit Einblick in die verdeckten Hürden)
 * zufall: alles zufällig
 * druck : Druck, so früh es geht, alle sofort starten
 * Aufruf: node tests/balance.js [szenario-id]
 */
const { loadEngine, rng } = require('./sim');
const Bot = require('../bot.js');
const E = loadEngine();
function play(scId, nPlayers, policy, seed) {
  const r = rng(seed), S = E.newGame('BAL00', scId), X = E.sc(S);
  for (let i = 0; i < nPlayers; i++) E.addPlayer(S, 'p' + i + 'xxxxxxx', 'P' + i);
  E.startGame(S);
  for (let R = 1; R <= X.ROUNDS; R++) {
    E.startRound(S); S.step = 'aktion';
    S.order.forEach(pid => E.setChoice(S, pid, Bot.choose(E, S, pid, r, policy)));
    E.resolveRound(S);
  }
  return { o: E.outcome(S), u: E.total(S) };
}
const ids = process.argv[2] ? [process.argv[2]] : E.scenarios().map(x => x.id);
let fail = 0;
ids.forEach(id => {
  const X = E.scenario(id);
  console.log('\n== ' + X.titel + ' (Ziel ' + X.GOAL + ' von ' + X.TOTAL + ')');
  ['klug', 'zufall', 'druck'].forEach(pol => {
    const row = []; let wins = 0, games = 0;
    [5, 8, 12, 18, 26].forEach(n => {
      let w = 0, m = 0, u = 0; const N = 30;
      for (let s = 1; s <= N; s++) { const g = play(id, n, pol, s * 7 + n); if (g.o.k === 'win') w++; else if (g.o.k === 'mid') m++; u += g.u; }
      wins += w; games += N;
      row.push(n + 'P ' + String(Math.round(w / N * 100)).padStart(3) + '% Sieg Ø' + Math.round(u / N));
    });
    console.log(pol.padEnd(7), row.join(' | '));
    if (pol === 'klug' && wins / games < 0.8) { fail++; console.log('  ! Kluges Spiel gewinnt zu selten'); }
    if (pol !== 'klug' && wins / games > 0.1) { fail++; console.log('  ! ' + pol + ' gewinnt zu oft'); }
  });
});
process.exit(fail ? 1 : 0);
