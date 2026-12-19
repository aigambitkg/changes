/* Wandel-Simulation LIVE – szenarioneutrale Spielmechanik (läuft im Browser und in Node für Tests)
 *
 * Die Mechanik ist für jede Veränderung gleich: Gruppen von Menschen haben vier verdeckte Hürden
 * (Nicht-Wissen, Nicht-Können, Nicht-Wollen, Nicht-Dürfen). Ein Team wählt Maßnahmen, die Gruppen
 * wählen ihr Verhalten. Wer startet, solange eine Hürde hoch ist, wird überrollt.
 * Alles Inhaltliche (Organisation, Gruppen, Rollen, Maßnahmen, Ereignisse, Texte, 3D-Welt) steckt in
 * einem Szenario-Paket unter scenarios/. Neue Szenarien: siehe scenarios/README.md.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(this, function () {
  'use strict';

  const BK = ['W', 'K', 'O', 'D'];
  const BN = { W: 'Nicht-Wissen', K: 'Nicht-Können', O: 'Nicht-Wollen', D: 'Nicht-Dürfen' };
  const BHELP = {
    W: 'Die Leute wissen nicht, warum, was und wann. Hilft: erklären, zeigen, zielgruppengenau kommunizieren.',
    K: 'Die Leute können es (noch) nicht. Hilft: üben am echten Fall, Key User, Vereinfachung, Support.',
    O: 'Die Leute wollen nicht: Sorge, Kontrollverlust, kein eigener Nutzen. Hilft: beteiligen, Nutzen schaffen, Zusagen, Vertrauen.',
    D: 'Die Leute dürfen oder kommen nicht: Regeln, Zeit, Geräte, Freigaben fehlen. Hilft: Rahmen schaffen.'
  };
  const DEFAULT = 'kurswechsel';
  const REG = {}, LIST = [];

  /* ------------------------------------------------------------ Hilfen */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sc = S => REG[(S && S.sc) || DEFAULT] || REG[DEFAULT];
  const allOf = S => Object.keys(sc(S).DEPTS);
  const opsOf = S => { const X = sc(S); return Object.keys(X.DEPTS).filter(id => id !== X.STAB); };
  const maxB = d => Math.max(d.b.W, d.b.K, d.b.O, d.b.D);
  const avgB = d => (d.b.W + d.b.K + d.b.O + d.b.D) / 4;
  const topB = d => BK.slice().sort((a, b) => d.b[b] - d.b[a]);
  const level = v => v >= 65 ? 'hoch' : v >= 40 ? 'mittel' : 'niedrig';
  function adj(S, ds, k, v) { if (v < 0) v *= sc(S).EFF; ds.forEach(id => { const d = S.d[id]; d.b[k] = clamp(Math.round(d.b[k] + v), 0, 100); }); }
  const live = S => allOf(S).filter(id => S.d[id].live);
  const liveOps = S => opsOf(S).filter(id => S.d[id].live);
  const total = S => allOf(S).reduce((s, id) => s + S.d[id].users, 0);
  const T = (S, v) => { S.T = clamp(Math.round(S.T + v), 0, 100); };
  const Qd = (S, v) => { S.Q = clamp(Math.round(S.Q + v), 0, 100); };
  const pct = (S, id) => S.d[id].users / sc(S).DEPTS[id].n;
  function insight(S, dept, full) {
    const X = sc(S), d = S.d[dept], t = topB(d);
    const txt = full
      ? X.DEPTS[dept].kurz + ': ' + BK.map(k => BN[k] + ' ' + level(d.b[k])).join(' · ') + '. O-Ton: ' + X.QUOTES[dept][t[0]]
      : X.DEPTS[dept].kurz + ': größte Hürde vermutlich ' + BN[t[0]] + ' (' + level(d.b[t[0]]) + ').';
    S.ins.push({ r: S.round, dept, txt });
    if (S.ins.length > 40) S.ins.shift();
  }
  const K = { BK, BN, BHELP, clamp, adj, T, Qd, insight, live, liveOps, total, pct, maxB, avgB, topB, level };

  /* ------------------------------------------------------------ Szenarien */
  function register(factory) {
    const X = factory(K);
    if (!X || !X.id) throw new Error('Szenario ohne id');
    X.ALL = Object.keys(X.DEPTS);
    X.OPS = X.ALL.filter(id => id !== X.STAB);
    X.TOTAL = X.ALL.reduce((s, id) => s + X.DEPTS[id].n, 0);
    X.ROUNDS = X.RN.length - 1;
    X.NEUTRAL = X.NEUTRAL || [];
    X.OVERRUN = X.OVERRUN || 70;
    X.QUIET = X.QUIET || {};
    X.hooks = X.hooks || {};
    if (!REG[X.id]) LIST.push(X.id);
    REG[X.id] = X;
    return X;
  }
  const scenario = id => REG[id] || null;
  const scenarios = () => LIST.map(id => REG[id]);

  /* ------------------------------------------------------------ Rollen */
  function getRole(id, S) {
    const X = sc(S);
    const zielAnliegen = (dept, k) => ({ t: 'Dein Anliegen wurde gelöst: ' + BN[k] + ' in deiner ' + (X.TXT.einheit || 'Gruppe') + ' liegt am Ende unter 35.', f: S2 => S2.d[dept].b[k] < 35 });
    const zielNichtUeberrollt = dept => ({ t: 'Deine ' + (X.TXT.einheit || 'Gruppe') + ' wurde nicht überrollt (kein Start, solange eine Hürde über ' + X.OVERRUN + ' lag).', f: S2 => !S2.f.overrun[dept] });
    if (X.ROLES[id]) return Object.assign({ id }, X.ROLES[id], X.ROLES[id].team === 'dept' ? { ziele: [zielAnliegen(X.ROLES[id].dept, X.ROLES[id].bar), zielNichtUeberrollt(X.ROLES[id].dept)] } : {});
    const m = /^X_([A-Z]{2,3})_(\d+)$/.exec(id || '');
    if (!m || !X.DEPTS[m[1]]) return null;
    const dept = m[1], i = +m[2], D = X.DEPTS[dept];
    const bar = BK[D.b.indexOf(Math.max.apply(null, D.b))];
    const g = X.EXTRA || {};
    return {
      id, team: 'dept', dept, bar, titel: (g.titel || 'Mitarbeiter:in') + ' ' + D.kurz, person: X.EXTRA_NAMES[i % X.EXTRA_NAMES.length], icon: D.icon,
      wer: (g.wer || 'Du arbeitest seit einigen Jahren im Bereich {name}. Du machst deine Arbeit gut und hast von der Veränderung gehört.').replace('{name}', D.name),
      problem: 'In deiner ' + (X.TXT.einheit || 'Gruppe') + ' ist die größte Hürde: ' + BN[bar] + '. ' + BHELP[bar].split(' Hilft')[0],
      saetze: [X.QUOTES[dept][bar]],
      bord: g.bord || 'Du gehst an Bord, wenn diese Hürde in deiner Gruppe spürbar kleiner geworden ist.',
      ziele: [zielAnliegen(dept, bar), zielNichtUeberrollt(dept)]
    };
  }

  /* ------------------------------------------------------------ Spielzustand */
  function newGame(code, scId) {
    const X = REG[scId] || REG[DEFAULT];
    const d = {};
    X.ALL.forEach(id => { const b = X.DEPTS[id].b; d[id] = { users: 0, live: 0, mod: 0, b: { W: b[0], K: b[1], O: b[2], D: b[3] } }; });
    return {
      v: 2, sc: X.id, code, phase: 'lobby', round: 0, step: '', players: {}, order: [], d, T: X.T0, Q: X.Q0, budget: X.START_BUDGET, ds: 1,
      f: X.flags(), used: {}, choices: {}, log: [], ins: [], ev: null, hist: [], res: null, seq: 0
    };
  }
  function addPlayer(S, pid, name) {
    if (S.players[pid]) { S.players[pid].name = name || S.players[pid].name; return; }
    S.players[pid] = { name: String(name || 'Gast').slice(0, 24), role: null, acts: [], extra: [], slots: 1, ready: false, halt: [] };
    S.order.push(pid);
    if (S.phase !== 'lobby') assignLate(S, pid);
  }
  function removePlayer(S, pid) { delete S.players[pid]; S.order = S.order.filter(x => x !== pid); delete S.choices[pid]; }
  function actsFor(S, p) {
    const r = getRole(p.role, S); if (!r) return [];
    if (r.team === 'change') return ['CT', p.role].concat(p.extra);
    return r.lead ? ['DEPT', 'LEAD'] : ['DEPT'];
  }
  function recount(S) {
    const X = sc(S);
    const ps = S.order.map(id => S.players[id]);
    const ct = ps.filter(p => getRole(p.role, S) && getRole(p.role, S).team === 'change' && X.NEUTRAL.indexOf(p.role) < 0);
    const dp = ps.filter(p => getRole(p.role, S) && getRole(p.role, S).team === 'dept');
    S.ds = Math.min(1, 5 / Math.max(1, dp.length));
    const slots = clamp(Math.ceil(4 / Math.max(1, ct.length)), 1, 3);
    ps.forEach(p => { p.slots = (ct.indexOf(p) >= 0) ? slots : 1; p.acts = actsFor(S, p); });
  }
  function assignRoles(S) {
    const X = sc(S), RO = X.ROLE_ORDER, EX = X.EXTRA_DEPTS;
    S.order.forEach((pid, i) => { const p = S.players[pid]; p.role = i < RO.length ? RO[i] : 'X_' + EX[(i - RO.length) % EX.length] + '_' + (i - RO.length); p.extra = []; p.ready = false; });
    const taken = S.order.map(pid => S.players[pid].role);
    const ct = S.order.map(pid => S.players[pid]).filter(p => getRole(p.role, S).team === 'change' && X.NEUTRAL.indexOf(p.role) < 0);
    X.MERGE.filter(r => taken.indexOf(r) < 0).forEach((r, i) => { if (ct.length) ct[i % ct.length].extra.push(r); });
    recount(S);
  }
  function assignLate(S, pid) {
    const X = sc(S), EX = X.EXTRA_DEPTS;
    const taken = S.order.map(id => S.players[id].role);
    let role = X.ROLE_ORDER.find(r => X.ROLES[r].team === 'dept' && taken.indexOf(r) < 0);
    if (!role) { let i = 0; while (taken.indexOf('X_' + EX[i % EX.length] + '_' + i) >= 0) i++; role = 'X_' + EX[i % EX.length] + '_' + i; }
    S.players[pid].role = role; recount(S);
  }
  function log(S, txt, cls) { S.log.push({ r: S.round, t: txt, c: cls || '' }); if (S.log.length > 80) S.log.shift(); }

  function startGame(S) { assignRoles(S); S.phase = 'brief'; }
  function startRound(S) {
    const X = sc(S);
    S.round++; S.phase = 'play'; S.step = 'lage'; S.choices = {}; S.res = null;
    if (X.hooks.onRoundStart) X.hooks.onRoundStart(S);
    X.ALL.forEach(id => { S.d[id].mod = 0; });
    S.ev = X.EV[S.round](S);
    log(S, X.RN[S.round].w + ' · ' + S.ev.titel, 'ev');
  }
  function available(S, p) {
    const A = sc(S).A;
    return Object.keys(A).filter(id => { const a = A[id]; if (p.acts.indexOf(a.r) < 0) return false; if (a.min && S.round < a.min) return false; if (a.once && S.used[id + ':']) return false; return true; });
  }
  const canLive = (S, p) => { const X = sc(S); return p.acts.indexOf(X.LIVE_ROLE) >= 0 && S.round >= X.LIVE_FROM; };
  function setChoice(S, pid, ch) {
    const X = sc(S), p = S.players[pid]; if (!p || S.phase !== 'play' || S.step !== 'aktion') return;
    const av = available(S, p);
    const picks = (ch.picks || []).filter(x => x && av.indexOf(x.a) >= 0 && (!X.A[x.a].tg || X.DEPTS[x.t])).slice(0, p.slots);
    const c = { picks, done: true };
    if (ch.haltung) c.haltung = clamp(ch.haltung | 0, 1, 5);
    if (canLive(S, p)) c.live = (ch.live || []).filter(id => X.OPS.indexOf(id) >= 0 && !S.d[id].live);
    S.choices[pid] = c;
  }
  function target(S, id) {
    const X = sc(S), d = S.d[id], n = X.DEPTS[id].n;
    const r = 1 - (X.WMAX * maxB(d) + (1 - X.WMAX) * avgB(d)) / 100;
    const qf = 0.55 + 0.45 * S.Q / 100;
    let t = n * Math.min(1, r * qf * X.POT);
    if (X.hooks.targetMod) t = X.hooks.targetMod(S, id, t, n);
    return clamp(Math.round(t + d.mod), 0, n);
  }
  const capacity = S => { const h = sc(S).hooks; return h.cap ? h.cap(S) : 14; };
  const capacityBase = S => { const h = sc(S).hooks; return h.capBase ? h.capBase(S) : capacity(S); };

  function resolveRound(S) {
    const X = sc(S), A = X.A, H = X.hooks, ALL = X.ALL, OPS = X.OPS, DEPTS = X.DEPTS, dn = id => DEPTS[id].kurz;
    const R = S.round, before = total(S), lines = [];
    const say = (t, c) => { lines.push({ t, c: c || '' }); log(S, t, c); };
    const picks = [];
    S.order.forEach(pid => { const c = S.choices[pid], p = S.players[pid]; if (!c) return; if (c.haltung) p.halt[R - 1] = c.haltung; c.picks.forEach(x => picks.push({ pid, a: x.a, t: x.t })); });
    picks.sort((x, y) => X.PRIO[A[x.a].r] - X.PRIO[A[y.a].r]);
    const stop = !!X.STOP_ACTION && picks.some(x => x.a === X.STOP_ACTION);
    const quiet = {};
    picks.forEach(x => {
      const a = A[x.a], p = S.players[x.pid], role = getRole(p.role, S);
      if (a.once && S.used[x.a + ':']) return;
      if (S.budget < a.c) { say('Kein Budget mehr für: ' + a.n + '.', 'bad'); return; }
      S.budget -= a.c;
      const key = x.a + ':' + (a.tg ? x.t : '');
      const n = S.used[key] || 0, m = [1, 0.6, 0.4, 0.3][Math.min(n, 3)];
      const msg = a.fx(S, { t: x.t, m, p: x.pid, d: role.dept, s: S.ds });
      S.used[key] = n + 1;
      if (msg) say(msg, a.r === 'DEPT' || a.r === 'LEAD' ? 'dept' : 'act');
      else quiet[x.a] = (quiet[x.a] || 0) + 1;
    });
    Object.keys(X.QUIET).forEach(k => { if (quiet[k]) say(quiet[k] + ' ' + X.QUIET[k], 'dept'); });
    if (H.afterActions) H.afterActions(S, say);

    // Start in Gruppen (Live-Schaltung)
    let fresh = [];
    const lPid = S.order.find(pid => S.players[pid].acts.indexOf(X.LIVE_ROLE) >= 0);
    const want = lPid && S.choices[lPid] && S.choices[lPid].live || [];
    if (R >= X.LIVE_FROM && want.length) {
      if (stop) say('Geplante' + (X.TXT.stopNoun ? ' ' + X.TXT.stopNoun : 'r Start') + ' (' + want.map(dn).join(', ') + ') wurde durch den Einspruch gestoppt.', 'bad');
      else {
        if (!live(S).length && H.beforeFirstLive) H.beforeFirstLive(S);
        want.forEach(id => { S.d[id].live = R; if (maxB(S.d[id]) > X.OVERRUN) S.f.overrun[id] = true; });
        if (X.STAB && !S.d[X.STAB].live) S.d[X.STAB].live = R;
        fresh = want.slice();
        say(X.TXT.liveVerb + ': ' + want.map(dn).join(', ') + '.', 'live');
        const ov = want.filter(id => S.f.overrun[id] && S.d[id].live === R);
        if (ov.length) say('Überrollt: ' + ov.map(dn).join(', ') + ' ' + (X.TXT.overrunVerb || 'ist gestartet') + ', obwohl dort eine Hürde über ' + X.OVERRUN + ' lag.', 'bad');
      }
    }

    // Drift
    const drift = Math.round((50 - S.T) * 0.12);
    adj(S, OPS, 'O', drift); adj(S, ALL, 'W', -3);
    if (S.Q < 50 && liveOps(S).length) { adj(S, liveOps(S), 'O', 5); adj(S, liveOps(S), 'K', 3); say(X.TXT.qLow, 'bad'); }

    // Unterstützungs-Kapazität
    const cap = capacity(S);
    const older = liveOps(S).filter(id => fresh.indexOf(id) < 0 && S.d[id].b.K > 50);
    const load = fresh.reduce((s, id) => s + DEPTS[id].n, 0) + older.reduce((s, id) => s + 0.3 * DEPTS[id].n, 0);
    const over = Math.round(load - cap);
    if (over > 0 && (fresh.length || older.length)) {
      adj(S, fresh.length ? fresh : older, 'K', Math.min(22, Math.round(over * 0.8)));
      adj(S, fresh.length ? fresh : older, 'O', Math.min(10, Math.round(over * 0.3)));
      T(S, -Math.min(10, Math.round(over / 3)));
      say('Der ' + X.TXT.support + ' ist überlastet (Bedarf ' + Math.round(load) + ', Kapazität ' + cap + '). Fragen bleiben liegen, das Nicht-Können steigt.', 'bad');
    }

    // Beteiligung
    const by = {};
    ALL.forEach(id => {
      const d = S.d[id]; const u0 = d.users;
      if (d.live) { const tg = target(S, id); if (tg > d.users) d.users += Math.ceil((tg - d.users) * 0.65); else d.users -= Math.ceil((d.users - tg) * 0.5); d.users = clamp(d.users, 0, DEPTS[id].n); }
      by[id] = { u: d.users, d: d.users - u0 };
    });
    if (H.afterUsage) H.afterUsage(S, say);
    S.T = clamp(S.T, 0, 100);
    const now = total(S);
    const dp = S.order.map(pid => S.players[pid]).filter(p => p.halt[R - 1]);
    const halt = dp.length ? dp.reduce((s, p) => s + p.halt[R - 1], 0) / dp.length : null;
    S.hist.push({ r: R, users: now, T: S.T, Q: S.Q, budget: S.budget, by: ALL.reduce((o, id) => (o[id] = S.d[id].users, o), {}), halt });
    S.res = { r: R, users: now, delta: now - before, lines, by };
    S.step = 'ergebnis';
    log(S, 'Stand nach ' + X.RN[R].w + ': ' + now + ' von ' + X.TOTAL + ' ' + X.TXT.usersShort + '.', 'sum');
  }

  const outcome = S => sc(S).outcome(S);
  function goals(S, pid) { const p = S.players[pid], r = p && getRole(p.role, S); if (!r) return []; return r.ziele.map(z => ({ t: z.t, ok: !!z.f(S) })); }

  // Persönliche Anweisung je Runde
  function brief(S, pid) {
    const X = sc(S), p = S.players[pid], r = p && getRole(p.role, S); if (!r || !S.round) return null;
    if (r.team === 'dept') {
      const d = S.d[r.dept], v = d.b[r.bar];
      let st, tx, h;
      if (v >= 60) { st = 'Ablehnend'; h = '1–2'; tx = 'Dein Anliegen ist nicht gelöst. Bleib skeptisch und zeig das auch. Nenne dein Problem nicht beim Namen, sondern rede in typischen Sätzen deiner Rolle.'; }
      else if (v >= 35) { st = 'Abwartend'; h = '2–3'; tx = 'Es bewegt sich etwas, aber es reicht dir noch nicht. Frag nach, fordere Konkretes, lass dich noch nicht ganz gewinnen.'; }
      else { st = 'Offen'; h = '4–5'; tx = 'Dein Anliegen wurde weitgehend gelöst. Du darfst dich überzeugen lassen, es ausprobieren und Gutes weitererzählen.'; }
      const andere = BK.filter(k => k !== r.bar && d.b[k] >= 60).map(k => BN[k]);
      const E = X.TXT.einheit || 'Gruppe';
      return { stufe: st, haltung: h, text: tx, wert: v, bar: r.bar, extra: andere.length ? 'In deiner ' + E + ' ist außerdem hoch: ' + andere.join(', ') + '.' : '', live: d.live ? 'Deine ' + E + ' ist ' + X.TXT.live + '.' : (S.round >= X.LIVE_FROM ? 'Deine ' + E + ' ist ' + X.TXT.notLive + '.' : '') };
    }
    return { text: X.HINTS[S.round] };
  }

  // Für alle, die das alte Spiel direkt nutzen: Werte des Standard-Szenarios auf oberster Ebene
  const api = {
    BK, BN, BHELP, K, register, scenario, scenarios, sc, getRole, newGame, addPlayer, removePlayer, startGame, startRound, available, canLive, setChoice,
    resolveRound, outcome, goals, brief, total, target, capacity, capacityBase, maxB, topB, level, live, liveOps, recount
  };
  return api;
});
