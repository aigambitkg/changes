/* Regressionstest: Das Szenario „Kurswechsel“ verhält sich in der neuen Engine exakt wie in der alten */
const { loadEngine, rng } = require('./sim');
const OLD = require(process.argv[2] || '/tmp/engine_old.js');
const NEW = loadEngine();
function play(E, seed, isNew) {
  const r = rng(seed), S = isNew ? E.newGame('TEST0', 'kurswechsel') : E.newGame('TEST0');
  const n = 1 + Math.floor(r() * 30);
  for (let i = 0; i < n; i++) E.addPlayer(S, 'p' + i + 'xxxxxxx', 'P' + i);
  E.startGame(S);
  const X = isNew ? E.sc(S) : E;
  for (let R = 1; R <= 6; R++) {
    E.startRound(S); S.step = 'aktion';
    if (r() < 0.15) E.addPlayer(S, 'late' + R + 'xxxxx', 'L' + R);
    S.order.forEach(pid => {
      const p = S.players[pid], av = E.available(S, p);
      const picks = [];
      for (let k = 0; k < p.slots && av.length; k++) picks.push({ a: av[Math.floor(r() * av.length)], t: X.OPS[Math.floor(r() * X.OPS.length)] });
      const live = X.OPS.filter(() => r() < 0.3);
      if (r() < 0.9) E.setChoice(S, pid, { picks, haltung: 1 + Math.floor(r() * 5), live });
    });
    E.resolveRound(S);
  }
  const o = JSON.parse(JSON.stringify(S)); delete o.sc; delete o.v; return { S: o, out: E.outcome(S) };
}
let bad = 0;
for (let seed = 1; seed <= 400; seed++) {
  const a = JSON.stringify(play(OLD, seed, false)), b = JSON.stringify(play(NEW, seed, true));
  if (a !== b) { bad++; if (bad < 3) { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { console.log('Seed', seed, 'weicht ab bei', i, '\nalt:', a.slice(i - 80, i + 120), '\nneu:', b.slice(i - 80, i + 120)); break; } } }
}
console.log(bad ? 'FEHLER: ' + bad + ' von 400 Partien weichen ab' : 'OK: 400 Partien identisch');
process.exit(bad ? 1 : 0);
