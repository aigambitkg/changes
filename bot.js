/* Bot – spielt eine Rolle nachvollziehbar „klug“: Maßnahmen passend zur größten Hürde,
 * Start nur ohne Überrollen. Wird im Erzählmodus (?demo=…) und im Balance-Test genutzt.
 * Der Bot sieht die verdeckten Hürden. Er zeigt also, was möglich ist, nicht wie Menschen spielen.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Bot = factory();
})(this, function () {
  'use strict';
  const clone = o => JSON.parse(JSON.stringify(o));
  function score(E, S, wQ) {
    const X = E.sc(S); let s = 0;
    X.OPS.forEach(id => { const d = S.d[id]; s -= X.DEPTS[id].n * (X.WMAX * E.maxB(d) + (1 - X.WMAX) * (d.b.W + d.b.K + d.b.O + d.b.D) / 4); });
    return s + S.T * 12 + S.Q * (wQ || 25) + S.budget * 4 + E.total(S) * 30;
  }
  // policy: 'klug' | 'zufall' | 'druck'
  function choose(E, S, pid, rnd, policy) {
    const r = rnd || Math.random, X = E.sc(S), R = S.round;
    const p = S.players[pid], role = E.getRole(p.role, S), av = E.available(S, p);
    let picks = [], live = [], haltung = 3;
    if (policy === 'zufall') {
      for (let k = 0; k < p.slots && av.length; k++) picks.push({ a: av[Math.floor(r() * av.length)], t: X.OPS[Math.floor(r() * X.OPS.length)] });
      live = X.OPS.filter(() => r() < 0.3);
      return { picks, haltung: 1 + Math.floor(r() * 5), live };
    }
    if (role.team === 'dept') {
      const d = S.d[role.dept], v = d.b[role.bar];
      const tst = X.TXT.testAct, melde = av.find(a => a.indexOf('melden') >= 0) || av[0];
      picks = [{ a: d.live && av.indexOf(tst) >= 0 ? tst : melde }];
      if (policy === 'klug' && role.lead && R <= 3) { const l = av.find(a => X.A[a].r === 'LEAD' && X.A[a].fx.toString().indexOf("'O', -") >= 0); if (l) picks = [{ a: l }]; }
      haltung = v >= 60 ? 1 + Math.floor(r() * 2) : v >= 35 ? 2 + Math.floor(r() * 2) : 4 + Math.floor(r() * 2);
      return { picks, haltung, live };
    }
    const used = [];
    for (let k = 0; k < p.slots; k++) {
      let best = null, bs = -1e9;
      av.forEach(a => {
        if (used.indexOf(a) >= 0) return;
        const A = X.A[a];
        if (policy === 'druck' && /druck|pflicht/i.test(a)) { best = { a, t: null }; bs = 1e9; return; }
        if (A.c > S.budget) return;
        (A.tg ? X.OPS : [null]).forEach(t => {
          const C = clone(S);
          A.fx(C, { t, m: 1, p: pid, d: role.dept, s: C.ds }); C.budget -= A.c;
          const sc = score(E, C) + r() * 3;
          if (sc > bs) { bs = sc; best = { a, t }; }
        });
      });
      if (best) { picks.push(best); used.push(best.a); }
    }
    if (E.canLive(S, p)) {
      if (policy === 'druck') live = X.OPS.filter(id => !S.d[id].live);
      else {
        let load = 0; const cap = E.capacity(S) + 20;
        X.OPS.filter(id => !S.d[id].live && E.maxB(S.d[id]) <= X.OVERRUN - 2).sort((a, b) => E.maxB(S.d[a]) - E.maxB(S.d[b]))
          .forEach(id => { if (load + X.DEPTS[id].n <= cap || R >= X.ROUNDS - 1) { live.push(id); load += X.DEPTS[id].n; } });
      }
    }
    return { picks, haltung, live };
  }
  return { choose, score };
});
