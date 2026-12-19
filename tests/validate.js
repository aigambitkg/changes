/* Prüft jedes Szenario auf Vollständigkeit. Aufruf: node tests/validate.js */
const { loadEngine } = require('./sim');
const E = loadEngine();
let bad = 0;
const err = (x, m) => { bad++; console.log('  ✗ ' + x.id + ': ' + m); };
E.scenarios().forEach(x => {
  console.log(x.icon + ' ' + x.titel + ' (' + x.id + ')');
  ['titel', 'teaser', 'feld', 'GOAL', 'START_BUDGET', 'EFF', 'POT', 'WMAX', 'T0', 'Q0', 'STAB', 'LIVE_ROLE', 'LIVE_FROM', 'INTRO', 'RETRO', 'TXT', 'FLAGS', 'STORY', 'WORLD'].forEach(k => { if (x[k] == null) err(x, 'fehlt: ' + k); });
  if (!x.DEPTS[x.STAB]) err(x, 'STAB ist keine Gruppe');
  if (x.GOAL > x.TOTAL) err(x, 'Ziel größer als Gesamtzahl');
  x.ALL.forEach(id => { const D = x.DEPTS[id]; if (!D.b || D.b.length !== 4) err(x, id + ': b braucht 4 Werte'); if (!x.QUOTES[id]) err(x, id + ': QUOTES fehlen'); else E.BK.forEach(b => { if (!x.QUOTES[id][b]) err(x, id + ': QUOTE ' + b + ' fehlt'); }); });
  ['EV', 'MOD', 'HINTS'].forEach(k => { if (x[k].length !== x.RN.length) err(x, k + ' braucht ' + (x.RN.length - 1) + ' Runden'); });
  x.ROLE_ORDER.forEach(r => { if (!x.ROLES[r]) err(x, 'ROLE_ORDER nennt unbekannte Rolle ' + r); });
  Object.keys(x.ROLES).forEach(r => { const R = x.ROLES[r]; if (!x.DEPTS[R.dept]) err(x, r + ': unbekannte Gruppe ' + R.dept); if (R.team === 'dept' && E.BK.indexOf(R.bar) < 0) err(x, r + ': bar fehlt'); if (R.team === 'change' && !R.ziele) err(x, r + ': ziele fehlen'); });
  if (!x.ROLES[x.LIVE_ROLE]) err(x, 'LIVE_ROLE ist keine Rolle');
  x.EXTRA_DEPTS.forEach(d => { if (!x.DEPTS[d]) err(x, 'EXTRA_DEPTS: ' + d); });
  const f = x.flags(); x.FLAGS.forEach(([k]) => { if (!(k in f)) err(x, 'FLAGS nennt unbekannte Marke ' + k); });
  Object.keys(x.A).forEach(a => { const A = x.A[a]; if (x.PRIO[A.r] == null) err(x, a + ': PRIO fehlt für ' + A.r); if (!x.GRP[A.r]) err(x, a + ': GRP fehlt für ' + A.r); if (typeof A.fx !== 'function') err(x, a + ': fx fehlt'); });
  if (x.STOP_ACTION && !x.A[x.STOP_ACTION]) err(x, 'STOP_ACTION unbekannt');
  if (!x.A[x.TXT.testAct]) err(x, 'TXT.testAct unbekannt');
  // Rauchtest: jede Rollenzahl von 1 bis 40 einmal durchspielen
  for (let n = 1; n <= 40; n += 3) {
    try {
      const S = E.newGame('VAL00', x.id); for (let i = 0; i < n; i++) E.addPlayer(S, 'v' + i + 'xxxxxxx', 'V');
      E.startGame(S); for (let R = 1; R <= x.ROUNDS; R++) { E.startRound(S); S.step = 'aktion'; S.order.forEach(pid => { const p = S.players[pid], av = E.available(S, p); E.setChoice(S, pid, { picks: av.slice(0, p.slots).map(a => ({ a, t: x.OPS[0] })), haltung: 3, live: x.OPS }); }); E.resolveRound(S); E.brief(S, S.order[0]); }
      E.outcome(S); S.order.forEach(pid => E.goals(S, pid));
    } catch (e) { err(x, 'Absturz mit ' + n + ' Personen: ' + e.message); break; }
  }
});
console.log(bad ? '\n' + bad + ' Fehler' : '\nAlle Szenarien vollständig.');
process.exit(bad ? 1 : 0);
