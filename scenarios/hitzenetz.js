/* Szenario „Hitzenetz Lindenau“ – eine Kleinstadt ohne Klimamanager baut mit Ehrenamtlichen und KI
 * ein Hitzeschutz-Netz für allein lebende Senioren.
 * Bezug zu den Themen für 2027: Hitze und Starkregen – wer schützt wen? (18), Leichte Sprache (39),
 * Ehrenamt unter Druck (36), Spender- und Personendaten und Vertrauen (49).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.Engine.register(factory);
})(this, function (K) {
  'use strict';
  const { adj, T, Qd, insight, live, liveOps, total, pct, maxB } = K;

  const GOAL = 56;
  const DEPTS = {
    NH: { name: 'Nachbarschaftshilfe (Anrufkette)', kurz: 'Nachbarschaft', icon: '🤝', n: 16, b: [50, 55, 50, 35] },
    PF: { name: 'Ambulanter Pflegedienst', kurz: 'Pflege', icon: '🩺', n: 12, b: [45, 40, 50, 70] },
    TR: { name: 'Seniorentreff & Gemeindezentrum', kurz: 'Seniorentreff', icon: '☕', n: 10, b: [60, 55, 30, 30] },
    RH: { name: 'Rathaus & Bauhof', kurz: 'Rathaus', icon: '🏛️', n: 10, b: [40, 45, 40, 65] },
    AP: { name: 'Apotheken & Hausarztpraxen', kurz: 'Praxen', icon: '💊', n: 8, b: [40, 35, 65, 45] },
    JV: { name: 'Sportverein & Jugendfeuerwehr', kurz: 'Jugend', icon: '⚽', n: 9, b: [70, 15, 30, 40] },
    HT: { name: 'Klimabeirat & Hitze-Team', kurz: 'Hitze-Team', icon: '🌡️', n: 5, b: [15, 20, 10, 15] }
  };
  const OPS = Object.keys(DEPTS).filter(x => x !== 'HT');
  const ALL = Object.keys(DEPTS);
  const dn = id => DEPTS[id].kurz;

  const QUOTES = {
    NH: { W: '„Was macht die KI denn genau? Anrufen kann ich selber.“', K: '„Ich soll eine App bedienen? Ich hab Mühe mit dem Anrufbeantworter.“', O: '„Ich rufe Frau Kessler an, weil ich sie kenne. Nicht, weil ein Computer es mir sagt.“', D: '„Im Juli bin ich bei meiner Tochter. Wer übernimmt dann?“' },
    PF: { W: '„Ist das dann eine Pflicht für uns?“', K: '„Zwischen zwei Patienten habe ich vier Minuten, inklusive Parkplatzsuche.“', O: '„Noch ein Programm, noch mehr Doku. Bezahlt wird das nicht.“', D: '„Wir haben keine Zeit im Tourenplan, und Patientendaten geben wir nicht raus.“' },
    TR: { W: '„Davon hat uns niemand etwas gesagt. Stand das im Amtsblatt?“', K: '„Wer zeigt uns das? Wir haben hier einen Computer von 2014.“', O: '„Wenn es den Leuten hilft, machen wir mit.“', D: '„Dürfen wir den Raum am Wochenende überhaupt öffnen?“' },
    RH: { W: '„Wer ist eigentlich zuständig, Ordnungsamt oder Sozialamt?“', K: '„Die Daten vom Wetterdienst kommen als PDF. Das liest keiner.“', O: '„Noch ein Projekt ohne Stelle.“', D: '„Ohne Ratsbeschluss und Haushaltsmittel kann ich keine Bauhof-Stunden freigeben.“' },
    AP: { W: '„Was erwartet ihr von uns?“', K: '„Ein Aushang an der Kasse geht. Mehr nicht.“', O: '„Wir haben genug zu tun. Und am Ende haften wir, wenn die KI was Falsches sagt.“', D: '„Patienten darauf anzusprechen, ist rechtlich heikel.“' },
    JV: { W: '„Hitzenetz? Nie gehört. Sagt uns einfach, wann wir wo Wasser verteilen sollen.“', K: '„Am Handy? Kein Problem.“', O: '„Klar, machen wir.“', D: '„Wir sind minderjährig zum Teil. Dürfen wir allein zu fremden Leuten?“' },
    HT: { W: '„Wir kennen den Plan.“', K: '„Wir üben noch.“', O: '„Wir stehen dahinter.“', D: '„Keine Hürden.“' }
  };

  const ROLES = {
    NB: { team: 'change', dept: 'HT', titel: 'Klimakoordinatorin (ehrenamtlich)', person: 'Nora Becker', icon: '🌡️',
      wer: 'Lindenau hat 8.000 Einwohner und keinen Klimamanager. Du bist Lehrerin und hast das Hitzenetz angestoßen, in deiner Freizeit.',
      auftrag: 'Finde heraus, was die Partner wirklich bremst, und sorge dafür, dass jede Maßnahme zur Ursache passt. Ab Woche 4 entscheidest du, welche Partner in die Sommerwache einsteigen.',
      tipp: 'Du kannst niemanden anweisen. Partner machen mit, wenn sie wissen, können, wollen und dürfen.',
      ziele: [{ t: 'Mindestens 56 von 70 Partnern sind im Hitzenetz aktiv.', f: S => total(S) >= GOAL }, { t: 'Das Vertrauen in der Stadt liegt am Ende bei mindestens 55.', f: S => S.T >= 55 }] },
    BM: { team: 'change', dept: 'HT', titel: 'Bürgermeister (Sponsor)', person: 'Thomas Rieger', icon: '🏛️',
      wer: 'Im letzten August musste der Rettungsdienst 14 Mal zu allein lebenden Senioren, die in der Hitze nicht mehr zurechtkamen. Das soll nicht wieder passieren.',
      auftrag: 'Du gibst Geld, Stunden und Zusagen. Dein Wort hat Gewicht, im Guten wie im Schlechten. Druck auf Vereine wirkt schnell, kostet aber Vertrauen.',
      tipp: 'Sichtbare Unterstützung ist dein stärkster Hebel, ein gebrochenes Versprechen der teuerste Fehler.',
      ziele: [{ t: 'Mindestens 56 von 70 sind im Hitzenetz aktiv.', f: S => total(S) >= GOAL }, { t: 'Du bist ohne zusätzliche Fördermittel ausgekommen.', f: S => !S.f.budgetPlus }] },
    YA: { team: 'change', dept: 'HT', titel: 'Digitalwerkstatt (VHS)', person: 'Yusuf Arslan', icon: '💻',
      wer: 'Du leitest die Digitalwerkstatt der Volkshochschule und hast die „Sommerwache“ gebaut: Sie liest die Hitzewarnungen, plant die Anrufkette, kennt die kühlen Orte und übersetzt in Leichte Sprache.',
      auftrag: 'Du machst die Sommerwache verlässlich, einfach und sicher. Du entscheidest, ob du Neues baust oder erst stabilisierst.',
      tipp: 'Eine falsche Auskunft bei 35 Grad kann gefährlich werden. Menschen prüfen, bevor etwas rausgeht.',
      ziele: [{ t: 'Die Verlässlichkeit der Sommerwache liegt am Ende bei mindestens 65.', f: S => S.Q >= 65 }, { t: 'Die Sommerwache war abgesichert, bevor eine Panne passierte.', f: S => !!S.f.kiBeforePanne }] },
    LV: { team: 'change', dept: 'HT', titel: 'Quartiersmanagement', person: 'Lena Vogt', icon: '🤝',
      wer: 'Du kennst die Vereine, die Nachbarschaften und die Menschen, die sich kümmern. Du bringst sie zusammen.',
      auftrag: 'Du sorgst dafür, dass alle es können und sich gesehen fühlen: Probealarm, Hitzepat:innen, Kühlschrank-Magnete.',
      tipp: 'Üben hilft nur bei Nicht-Können. Wer nicht will, kommt nicht zum Probealarm.',
      ziele: [{ t: 'Mindestens drei Hitzepat:innen sind benannt.', f: S => S.f.keyUsers >= 3 }, { t: 'Kein Partner wurde überrollt.', f: S => !Object.keys(S.f.overrun).length }] },
    DP: { team: 'change', dept: 'HT', titel: 'Datenschutz (Landkreis)', person: 'Dr. Karin Pohl', icon: '🛡️',
      wer: 'Eine Liste allein lebender Senioren mit Adresse und Telefonnummer ist genau das, was du schützen musst.',
      auftrag: 'Du sorgst für klare, einfache Regeln: Einwilligung, Datensparsamkeit, wer was sieht.',
      tipp: 'Regeln vor dem Start sind günstig. Nachher sind sie teuer.',
      ziele: [{ t: 'Die Datenschutz-Folgenabschätzung lag vor dem ersten Einstieg vor.', f: S => S.f.dsfaBeforeLive === true }, { t: 'Die Vereinbarung zum Hitzenetz ist unterschrieben.', f: S => !!S.f.bv }] },
    IS: { team: 'change', dept: 'HT', titel: 'Vorsitzende des Seniorenbeirats', person: 'Irmgard Schell, 79', icon: '⚖️',
      wer: 'Du sprichst für die Menschen, um die es geht. Ohne deine Unterschrift gibt es keine Vereinbarung zum Hitzenetz.',
      auftrag: 'Du vertrittst die Senioren. Du kannst die Vereinbarung unterschreiben, einen Einstieg aussetzen oder Sorgen sammeln.',
      tipp: 'Unterschreibe nur mit echten Sicherungen: Einwilligung, klare Regeln oder eine Zusage des Bürgermeisters.',
      ziele: [{ t: 'Die Vereinbarung ist mit echten Sicherungen unterschrieben.', f: S => !!S.f.bvSafe }, { t: 'Kein Partner wurde überrollt.', f: S => !Object.keys(S.f.overrun).length }] },
    WH: { team: 'dept', dept: 'NH', lead: 1, bar: 'K', titel: 'Koordinator der Nachbarschaftshilfe', person: 'Wolfgang Hein', icon: '🤝',
      wer: 'Du organisierst seit Jahren eine Telefonkette mit 16 Ehrenamtlichen. Der Jüngste ist 61.',
      problem: 'Deine Leute trauen sich die Technik nicht zu. Eine App, Passwörter, kleine Schrift: Das schreckt ab.',
      saetze: ['„Wir sind keine Computerleute.“', '„Wenn das so kompliziert ist wie das Online-Banking, steigen die Hälfte aus.“'],
      bord: 'Du gehst an Bord, wenn es ohne Smartphone geht oder jemand es geduldig zeigt.' },
    HB: { team: 'dept', dept: 'NH', bar: 'O', titel: 'Nachbarschaftshelferin', person: 'Helga Brandt', icon: '🤝',
      wer: 'Du rufst jeden Sommer fünf ältere Nachbarinnen an. Ihr kennt euch seit Jahrzehnten.',
      problem: 'Du fürchtest, dass aus Nachbarschaft eine Dienstleistung wird, gesteuert von einem Computer.',
      saetze: ['„Ich rufe an, weil ich sie kenne.“', '„Die merken doch sofort, wenn ich vom Zettel ablese.“'],
      bord: 'Du gehst an Bord, wenn klar ist, dass die Sommerwache nur erinnert und der Anruf von Mensch zu Mensch bleibt.' },
    SK: { team: 'dept', dept: 'PF', lead: 1, bar: 'D', titel: 'Pflegedienstleitung', person: 'Sandra Klein', icon: '🩺',
      wer: 'Du leitest den ambulanten Pflegedienst mit 12 Pflegekräften. Jede Minute ist durchgeplant.',
      problem: 'Im Tourenplan ist keine Zeit für einen Hitzecheck, und Patientendaten darfst du nicht weitergeben.',
      saetze: ['„Wer bezahlt die Minuten?“', '„Unsere Patientendaten bleiben bei uns.“'],
      bord: 'Du gehst an Bord, wenn der Hitzecheck in den Tourenplan passt und klar ist, welche Daten wohin gehen.' },
    MN: { team: 'dept', dept: 'PF', bar: 'O', titel: 'Pfleger', person: 'Marek Nowicki', icon: '🩺',
      wer: 'Du fährst die Frühtour. Du hast schon drei Programme kommen und gehen sehen.',
      problem: 'Du hast keine Lust auf noch ein Tool, das mehr Doku bringt und nach einem Jahr wieder verschwindet.',
      saetze: ['„Noch ein Programm. Toll.“', '„Fragt uns doch mal, was wir brauchen.“'],
      bord: 'Du gehst an Bord, wenn du gefragt wurdest und die Sommerwache dir Arbeit abnimmt statt macht.' },
    MC: { team: 'dept', dept: 'TR', lead: 1, bar: 'W', titel: 'Leiterin Seniorentreff', person: 'Maria Costa', icon: '☕',
      wer: 'Du leitest den Seniorentreff. Bei dir trinken jeden Mittwoch 40 Leute Kaffee.',
      problem: 'Dir hat niemand erklärt, was das Hitzenetz ist, was dein Treff dabei soll und ab wann.',
      saetze: ['„Stand das im Amtsblatt? Das liest doch keiner.“', '„Was sollen wir denn genau machen?“'],
      bord: 'Du gehst an Bord, wenn dir jemand in einfachen Worten erklärt, was sich für den Treff ändert.' },
    JW: { team: 'dept', dept: 'RH', lead: 1, bar: 'D', titel: 'Bauhofleiter', person: 'Jürgen Wolf', icon: '🏛️',
      wer: 'Deine Leute stellen Trinkbrunnen auf und könnten Räume öffnen. Wenn jemand es freigibt.',
      problem: 'Ohne Beschluss, Haushaltsmittel und klare Zuständigkeit kannst du keine Stunden freigeben.',
      saetze: ['„Wer zeichnet das ab?“', '„Die Hitzewarnung kommt als PDF. Bis das bei mir ist, ist es abends.“'],
      bord: 'Du gehst an Bord, wenn klar ist, wer zuständig ist, und die Warnung direkt bei dir landet.' },
    SA: { team: 'dept', dept: 'AP', lead: 1, bar: 'O', titel: 'Apothekerin', person: 'Dr. Selin Aydın', icon: '💊',
      wer: 'Du führst die Stadtapotheke. Viele ältere Menschen kommen jede Woche zu dir.',
      problem: 'Du hast genug zu tun und fürchtest, am Ende für eine falsche KI-Auskunft geradezustehen.',
      saetze: ['„Wer haftet, wenn die KI etwas Falsches sagt?“', '„Ein Aushang an der Kasse, mehr ist nicht drin.“'],
      bord: 'Du gehst an Bord, wenn Menschen jede Auskunft prüfen und du gefragt wurdest, was ihr leisten könnt.' },
    FA: { team: 'dept', dept: 'JV', bar: 'W', titel: 'Jugendwart', person: 'Finn Albers, 22', icon: '⚽',
      wer: 'Du betreust die Jugendfeuerwehr und die A-Jugend. Deine Leute würden sofort helfen.',
      problem: 'Bei euch weiß niemand, dass es das Hitzenetz gibt. Die Infos kommen nie bei euch an.',
      saetze: ['„Schickt uns das in die Gruppe, dann sind wir da.“', '„Hitzenetz? Nie gehört.“'],
      bord: 'Du gehst an Bord, sobald die Info euch dort erreicht, wo ihr sie lest.' }
  };
  const ROLE_ORDER = ['NB', 'WH', 'BM', 'SK', 'YA', 'MC', 'IS', 'JW', 'LV', 'SA', 'DP', 'HB', 'MN', 'FA'];
  const MERGE = ['BM', 'YA', 'LV', 'DP'];
  const EXTRA_NAMES = ['Ursula Graf', 'Emre Demir', 'Karl Seidel', 'Anja Roth', 'Olga Petrova', 'Lukas Weber', 'Hannelore Fritz', 'Samir Haddad', 'Christa Beck', 'Jan Peters', 'Leonie Schulz', 'Bernd Krause', 'Aylin Kaya', 'Rita Hofmann', 'Tim Becker', 'Doris Lang'];
  const EXTRA_DEPTS = ['NH', 'PF', 'TR', 'JV', 'RH'];

  /* --------------------------------------------------------------- Maßnahmen */
  const A = {
    ct_mit: { r: 'CT', n: 'Einen Nachmittag mit einem Partner unterwegs sein', c: 0, tg: 1, d: 'Kostet nur Zeit. Du erfährst die vermutlich größte Hürde. Senkt etwas Nicht-Wollen und Nicht-Wissen.', fx: (S, c) => { adj(S, [c.t], 'O', -3 * c.m); adj(S, [c.t], 'W', -2 * c.m); insight(S, c.t, false); return 'Einen Nachmittag mit dem Bereich ' + dn(c.t) + ' unterwegs. Eine neue Erkenntnis liegt vor.'; } },
    nb_gespr: { r: 'NB', n: 'Gespräche mit einem Partner führen', c: 1, tg: 1, d: 'Vollständiges Bild aller vier Hürden eines Partners, mit O-Ton.', fx: (S, c) => { adj(S, [c.t], 'O', -4 * c.m); adj(S, [c.t], 'W', -4 * c.m); insight(S, c.t, true); return 'Gespräche im Bereich ' + dn(c.t) + ' geführt. Das Hürdenprofil liegt vor.'; } },
    nb_komm: { r: 'NB', n: 'Erklären, wo es ankommt (Leichte Sprache, Gruppenchat, Mittwochskaffee)', c: 2, tg: 1, d: 'Was ändert sich für genau diesen Partner, ab wann, wozu? Wirkt stark auf Nicht-Wissen.', fx: (S, c) => { adj(S, [c.t], 'W', -26 * c.m); return dn(c.t) + ' weiß jetzt, was das Hitzenetz konkret bedeutet.'; } },
    nb_werk: { r: 'NB', n: 'Werkstatt: „Was soll die Sommerwache für euch können?“', c: 3, tg: 1, d: 'Der Partner gestaltet mit. Wirkt stark auf Nicht-Wollen.', fx: (S, c) => { adj(S, [c.t], 'O', -22 * c.m); adj(S, [c.t], 'W', -8 * c.m); T(S, 2); return dn(c.t) + ' wurde gefragt und gehört. Das Nicht-Wollen sinkt.'; } },
    nb_erfolg: { r: 'NB', n: 'Ersten Erfolg sichtbar machen (Probealarm-Ergebnis)', c: 1, min: 3, d: 'Wirkt nur, wenn ein Partner eingestiegen ist und dort über die Hälfte mitmacht. Sonst wirkt es wie Schönfärberei.', fx: (S, c) => { const ok = liveOps(S).some(id => pct(S, id) >= 0.5); if (ok) { adj(S, OPS, 'O', -8 * c.m); T(S, 5 * c.m); return 'Beim Probealarm haben 41 Senioren innerhalb einer Stunde einen Anruf bekommen. Das steht in der Zeitung.'; } T(S, -6); return 'Es wurde ein Erfolg gemeldet, den niemand nachvollziehen kann. Das kostet Vertrauen.'; } },
    nb_umfrage: { r: 'NB', n: 'Kurzumfrage bei allen Partnern', c: 2, d: 'Fünf Fragen, auf Papier und online. Zeigt für jeden Partner die größte Hürde.', fx: (S, c) => { OPS.forEach(id => insight(S, id, false)); T(S, 2); return 'Kurzumfrage ausgewertet. Für jeden Partner liegt die größte Hürde vor.'; } },
    bm_warum: { r: 'BM', n: 'Das Warum persönlich erklären (Bürgerversammlung)', c: 1, d: '14 Rettungseinsätze im letzten August. Der Bürgermeister erzählt, warum Lindenau handelt. Senkt Nicht-Wissen überall, etwas Nicht-Wollen, stärkt Vertrauen.', fx: (S, c) => { adj(S, ALL, 'W', -14 * c.m); adj(S, OPS, 'O', -5 * c.m); T(S, 5 * c.m); return 'Der Bürgermeister erklärt in der Bürgerversammlung, warum Lindenau ein Hitzenetz braucht.'; } },
    bm_zusage: { r: 'BM', n: 'Zusage: Die Liste bleibt im Rathaus, nur mit Einwilligung', c: 0, once: 1, d: 'Öffentlich und verbindlich: Wer auf die Liste kommt, entscheidet selbst. Die Daten dienen nur dem Hitzenetz. Achtung: Späterer Druck wäre Wortbruch.', fx: (S, c) => { S.f.zusage = true; adj(S, ['NH'], 'O', -10); adj(S, ['PF', 'AP'], 'O', -6); adj(S, OPS, 'D', -6); T(S, 5); return 'Zusage des Bürgermeisters: Nur mit Einwilligung, nur für das Hitzenetz, die Liste bleibt im Rathaus.'; } },
    bm_stunden: { r: 'BM', n: 'Bauhof-Stunden und Aufwandspauschale freigeben', c: 6, once: 1, d: 'Offiziell Zeit und ein kleines Entgelt für Partner. Senkt Nicht-Dürfen überall und Nicht-Können.', fx: (S, c) => { S.f.zeit = true; adj(S, OPS, 'D', -14); adj(S, OPS, 'K', -8); return 'Bauhof-Stunden und eine Aufwandspauschale für Partner sind freigegeben.'; } },
    bm_vorbild: { r: 'BM', n: 'Vorleben: Der Bürgermeister übernimmt selbst Anrufschichten', c: 1, min: 3, d: 'Er ruft an zwei Abenden selbst Senioren an, und die Zeitung ist dabei.', fx: (S, c) => { adj(S, OPS, 'O', -8 * c.m); T(S, 3 * c.m); return 'Der Bürgermeister übernimmt selbst zwei Anrufschichten.'; } },
    bm_druck: { r: 'BM', n: 'Ansage: Zuschüsse nur noch für Vereine im Hitzenetz', c: 0, min: 3, d: 'Bringt schnell mehr Anmeldungen, aber Vereine fühlen sich erpresst. Nicht-Wollen steigt, Vertrauen sinkt.', fx: (S, c) => { S.f.druck = true; adj(S, OPS, 'O', 13); T(S, S.f.zusage ? -16 : -11); return S.f.zusage ? 'Druck auf die Vereine trotz früherer Zusage. Das wird als Wortbruch empfunden.' : 'Ansage aus dem Rathaus: Zuschüsse nur für Vereine im Hitzenetz. Es wird unterschrieben, aber nicht mitgemacht.'; } },
    bm_foerder: { r: 'BM', n: 'Fördermittel Klimaanpassung beantragen', c: 0, once: 1, d: '15 Punkte zusätzlich. Der Fördergeber will einen ausführlichen Nachweis.', fx: (S, c) => { S.f.budgetPlus = true; S.budget += 15; return 'Fördermittel für Klimaanpassung bringen 15 Punkte zusätzlich.'; } },
    bm_alt: { r: 'BM', n: 'Alte Notfall-Telefonliste einstellen', c: 0, min: 4, once: 1, d: 'Solange die alte Liste parallel läuft, bleibt die Beteiligung gedeckelt. Zu früh eingestellt, verbrennt Brücken.', fx: (S, c) => { S.f.alt = true; const bad = OPS.filter(id => !S.d[id].live || S.d[id].b.K > 55); if (bad.length) { adj(S, bad, 'O', 10); T(S, -8); return 'Die alte Telefonliste ist eingestellt. Für ' + bad.map(dn).join(', ') + ' kam das zu früh.'; } T(S, 2); return 'Die alte Telefonliste ist eingestellt. Alle waren bereit, das Hitzenetz ist jetzt die eine Quelle.'; } },
    ya_orte: { r: 'YA', n: 'Kühle Orte, Trinkbrunnen und Öffnungszeiten erfassen', c: 4, d: 'Die Sommerwache kennt die echte Stadt statt Vermutungen. Hebt die Verlässlichkeit deutlich.', fx: (S, c) => { S.f.migr = true; Qd(S, 15 * c.m); return 'Kühle Orte, Trinkbrunnen und Öffnungszeiten sind erfasst und geprüft.'; } },
    ya_sparsam: { r: 'YA', n: 'Datensparsam bauen: nur Vorname und Telefon', c: 2, once: 1, d: 'Keine Diagnosen, keine Adressen in der KI. Senkt Nicht-Dürfen überall, besonders in der Pflege.', fx: (S, c) => { S.f.rechte = true; adj(S, OPS, 'D', -10); adj(S, ['PF'], 'D', -12); adj(S, ['NH', 'AP'], 'O', -6); return 'Die Sommerwache kennt nur Vorname und Telefonnummer. Alles andere bleibt bei den Menschen.'; } },
    ya_anruf: { r: 'YA', n: 'Sprachanruf statt App: kein Smartphone nötig', c: 4, once: 1, d: 'Die Sommerwache ruft Helfer:innen auf dem Festnetz an und sagt, wen sie anrufen sollen. Senkt Nicht-Können in Nachbarschaft und Seniorentreff stark.', fx: (S, c) => { adj(S, ['NH'], 'K', -22); adj(S, ['TR'], 'K', -14); adj(S, ['NH'], 'D', -6); return 'Die Sommerwache ruft jetzt auf dem Festnetz an. Ein Smartphone braucht niemand mehr.'; } },
    ya_warn: { r: 'YA', n: 'Hitzewarnung direkt an Rathaus, Bauhof und Pflege', c: 4, once: 1, d: 'Keine PDFs mehr: Die Warnung landet morgens um sechs als klare Nachricht. Senkt Nicht-Dürfen in Rathaus und Pflege.', fx: (S, c) => { adj(S, ['RH'], 'D', -26); adj(S, ['RH'], 'K', -8); adj(S, ['PF'], 'D', -12); return 'Die Hitzewarnung kommt morgens um sechs direkt bei Bauhof, Rathaus und Pflegedienst an.'; } },
    ya_sprech: { r: 'YA', n: 'Hitze-Sprechstunde im Seniorentreff', c: 3, min: 3, d: 'Gilt für diese Runde. Fängt die Fragen frisch eingestiegener Partner ab und senkt dort Nicht-Können.', fx: (S, c) => { S.f.hyper = true; adj(S, liveOps(S), 'K', -8); return 'Hitze-Sprechstunde: Yusuf beantwortet Fragen beim Mittwochskaffee.'; } },
    ya_planb: { r: 'YA', n: 'Analoger Plan B: Telefonbaum auf Papier', c: 2, once: 1, d: 'Wenn die Sommerwache ausfällt oder sich irrt, gibt es einen geordneten Weg zurück. Halbiert den Vertrauensschaden einer Panne.', fx: (S, c) => { S.f.rollback = true; return 'Der Telefonbaum auf Papier liegt bei jedem Partner im Schrank.'; } },
    ya_pruef: { r: 'YA', n: 'Mensch prüft jede Warnung und jeden kühlen Ort', c: 3, once: 1, d: 'Nichts geht ohne menschliche Freigabe raus, und die Sommerwache zeigt ihre Quelle. Stärkt Vertrauen und fängt Fehler ab.', fx: (S, c) => { S.f.poki = true; if (!S.f.panne) S.f.kiBeforePanne = true; T(S, 6); adj(S, OPS, 'O', -6); Qd(S, 4); return 'Jede Warnung und jeder kühle Ort wird von einem Menschen geprüft, bevor sie rausgehen.'; } },
    ya_einfach: { r: 'YA', n: 'Leichte Sprache und Großschrift überall', c: 3, d: 'Senkt Nicht-Können überall.', fx: (S, c) => { adj(S, OPS, 'K', -12 * c.m); return 'Alle Texte der Sommerwache gibt es jetzt in Leichter Sprache und großer Schrift.'; } },
    ya_sprachen: { r: 'YA', n: 'Hitzetipps in sechs Sprachen', c: 1, once: 1, d: 'Die KI übersetzt, Muttersprachler:innen prüfen. Senkt Nicht-Wissen überall und stärkt Vertrauen.', fx: (S, c) => { adj(S, OPS, 'W', -8); adj(S, ['TR', 'JV'], 'W', -6); T(S, 3); return 'Hitzetipps gibt es jetzt in sechs Sprachen, geprüft von Menschen aus der Stadt.'; } },
    ya_demo: { r: 'YA', n: 'Vorführen am Wetterbericht von morgen', c: 1, tg: 1, d: 'Zeigt den Nutzen an einem echten Fall. Senkt Nicht-Wissen und etwas Nicht-Können.', fx: (S, c) => { adj(S, [c.t], 'W', -16 * c.m); adj(S, [c.t], 'K', -5 * c.m); return 'Vorführung im Bereich ' + dn(c.t) + ' am Wetterbericht von morgen.'; } },
    lv_probe: { r: 'LV', n: 'Üben am echten Fall: Probealarm', c: 3, tg: 1, d: 'Wirkt stark auf Nicht-Können. Wer nicht will, macht beim Probealarm nicht mit.', fx: (S, c) => { const d = S.d[c.t]; if (d.b.O > 60) { adj(S, [c.t], 'K', -12 * c.m); adj(S, [c.t], 'O', 5); return 'Probealarm im Bereich ' + dn(c.t) + '. Die Hälfte hat nicht abgenommen: Das Problem war nicht das Können.'; } adj(S, [c.t], 'K', -28 * c.m); return 'Probealarm im Bereich ' + dn(c.t) + '. Das Nicht-Können sinkt deutlich.'; } },
    lv_paten: { r: 'LV', n: 'Hitzepat:in beim Partner benennen', c: 3, tg: 1, d: 'Eine Person vor Ort hilft den anderen. Erhöht dauerhaft die Unterstützung. Wirkt doppelt, wenn sich dort jemand freiwillig gemeldet hat.', fx: (S, c) => { S.f.keyUsers++; const v = S.f.volunteer[c.t] ? 2 : 1; adj(S, [c.t], 'K', -10 * v * c.m); adj(S, [c.t], 'O', -6 * v * c.m); return 'Hitzepat:in im Bereich ' + dn(c.t) + ' benannt' + (v > 1 ? ' (eine Freiwillige oder ein Freiwilliger: wirkt doppelt).' : '.'); } },
    lv_magnet: { r: 'LV', n: 'Kühlschrank-Magnet mit drei Schritten', c: 1, d: 'Senkt Nicht-Können ein wenig, überall.', fx: (S, c) => { adj(S, OPS, 'K', -7 * c.m); return 'Kühlschrank-Magnete mit drei Schritten sind verteilt.'; } },
    lv_ehrlich: { r: 'LV', n: 'Offenes Gespräch: Ersetzt die KI den Anruf von Mensch zu Mensch?', c: 2, d: 'Ehrlich klären, was die Sommerwache tut und was nie. Senkt Nicht-Wollen, besonders in der Nachbarschaft.', fx: (S, c) => { adj(S, ['NH'], 'O', -20 * c.m); adj(S, OPS, 'O', -6 * c.m); T(S, 3); return 'Offenes Gespräch: Die Sommerwache erinnert, angerufen wird von Mensch zu Mensch. In der Nachbarschaft fällt eine Last ab.'; } },
    lv_fest: { r: 'LV', n: 'Hitzehelden-Fest im Stadtpark', c: 3, once: 1, d: 'Wer hilft, wird gesehen. Senkt Nicht-Wollen in Nachbarschaft, Praxen und Jugend.', fx: (S, c) => { adj(S, ['NH'], 'O', -12); adj(S, ['AP', 'JV', 'PF'], 'O', -8); T(S, 2); return 'Hitzehelden-Fest im Stadtpark mit Eis für alle. Die Jugendfeuerwehr spritzt Wasser.'; } },
    dp_dsfa: { r: 'DP', n: 'Datenschutz-Folgenabschätzung für die Seniorenliste', c: 2, once: 1, d: 'Pflicht bei so einer Liste. Senkt Nicht-Dürfen und schützt vor bösem Erwachen.', fx: (S, c) => { S.f.dsfa = true; if (!live(S).length) S.f.dsfaBeforeLive = true; adj(S, OPS, 'D', -10); T(S, 3); return 'Die Datenschutz-Folgenabschätzung für die Seniorenliste liegt vor.'; } },
    dp_regeln: { r: 'DP', n: 'Hitzenetz-Regeln auf einer Seite', c: 2, once: 1, d: 'Wer darf was sehen, wer gibt frei, was passiert nach dem Sommer mit den Daten? Senkt Nicht-Dürfen überall.', fx: (S, c) => { S.f.regeln = true; adj(S, OPS, 'D', -16); adj(S, OPS, 'W', -4); return 'Die Hitzenetz-Regeln passen auf eine Seite und liegen bei jedem Partner.'; } },
    dp_kurz: { r: 'DP', n: 'Kurz-Unterweisung für einen Partner', c: 1, tg: 1, d: '20 Minuten: Welche Daten darf ich nutzen? Senkt dort Nicht-Dürfen.', fx: (S, c) => { adj(S, [c.t], 'D', -15 * c.m); adj(S, [c.t], 'K', -4 * c.m); return 'Kurz-Unterweisung im Bereich ' + dn(c.t) + '.'; } },
    is_unter: { r: 'IS', n: 'Vereinbarung zum Hitzenetz unterschreiben', c: 0, once: 1, d: 'Der Seniorenbeirat unterschreibt. Hebt das formale Nicht-Dürfen auf. Nur mit echten Sicherungen.', fx: (S, c) => vereinbarung(S, false) },
    is_stopp: { r: 'IS', n: 'Einspruch: Einstieg in dieser Runde aussetzen', c: 0, min: 3, d: 'Dein schärfstes Mittel. In dieser Runde steigt kein Partner ein.', fx: (S, c) => { T(S, -2); return 'Der Seniorenbeirat legt Einspruch ein. In dieser Runde steigt kein Partner ein.'; } },
    is_sprech: { r: 'IS', n: 'Sprechstunde: Sorgen sammeln und weitergeben', c: 0, d: 'Zeigt dem Hitze-Team die größte Hürde der zwei kritischsten Partner. Senkt etwas Nicht-Wollen.', fx: (S, c) => { adj(S, OPS, 'O', -4 * c.m); OPS.slice().sort((a, b) => maxB(S.d[b]) - maxB(S.d[a])).slice(0, 2).forEach(id => insight(S, id, false)); return 'Sprechstunde des Seniorenbeirats. Zwei Erkenntnisse gehen ans Hitze-Team.'; } },
    is_empf: { r: 'IS', n: 'Empfehlung: „Der Seniorenbeirat steht dahinter“', c: 0, d: 'Wirkt nur mit unterschriebener Vereinbarung. Senkt Nicht-Wollen überall.', fx: (S, c) => { if (!S.f.bv) return 'Der Seniorenbeirat kann noch nichts empfehlen: Es gibt keine Vereinbarung.'; adj(S, OPS, 'O', -10 * c.m); T(S, 4 * c.m); return 'Der Seniorenbeirat empfiehlt allen Partnern, mitzumachen.'; } },
    d_test: { r: 'DEPT', n: 'In der Sommerwache ernsthaft mitmachen', c: 0, d: 'Du machst wirklich mit. Zählt als Beteiligung und macht es anderen leichter.', fx: (S, c) => { const d = S.d[c.d]; if (!d.live) { adj(S, [c.d], 'W', -3 * c.s); return null; } d.mod += 1; adj(S, [c.d], 'K', -4 * c.s); return null; } },
    d_melden: { r: 'DEPT', n: 'Anliegen offen ansprechen', c: 0, d: 'Du sagst dem Hitze-Team offen, was eure größte Hürde ist. Es bekommt eine Erkenntnis.', fx: (S, c) => { insight(S, c.d, true); adj(S, [c.d], 'O', -4 * c.s); return 'Aus dem Bereich ' + dn(c.d) + ' kommt eine offene Rückmeldung ans Hitze-Team.'; } },
    d_flur_neg: { r: 'DEPT', n: 'Stadtgespräch: Bedenken weitertragen', c: 0, tg: 1, d: 'Du erzählst bei einem anderen Partner, was bei euch schlecht läuft. Dort steigt das Nicht-Wollen.', fx: (S, c) => { adj(S, [c.t], 'O', 7 * c.s); T(S, -1 * c.s); return 'Stadtgespräch: Im Bereich ' + dn(c.t) + ' machen Bedenken die Runde.'; } },
    d_flur_pos: { r: 'DEPT', n: 'Stadtgespräch: Gutes weitererzählen', c: 0, tg: 1, d: 'Du erzählst bei einem anderen Partner, was gut läuft. Wirkt nur halb, wenn es bei euch selbst noch hakt.', fx: (S, c) => { const h = maxB(S.d[c.d]) > 60 ? 0.5 : 1; adj(S, [c.t], 'O', -6 * c.s * h); adj(S, [c.t], 'W', -4 * c.s * h); return 'Stadtgespräch: Im Bereich ' + dn(c.t) + ' hört man Gutes über das Hitzenetz.'; } },
    d_liste: { r: 'DEPT', n: 'Eigene Telefonliste weiterführen', c: 0, min: 3, d: 'Du rufst weiter nach deiner Liste an und meldest nichts zurück. Spart dir Zeit, kostet Beteiligung.', fx: (S, c) => { S.d[c.d].mod -= 1; return null; } },
    d_pate: { r: 'DEPT', n: 'Als Hitzepat:in melden', c: 0, d: 'Du bietest an, anderen zu helfen. Wirkt richtig, wenn das Quartiersmanagement dich benennt.', fx: (S, c) => { S.f.volunteer[c.d] = true; adj(S, [c.d], 'K', -4 * c.s); return 'Im Bereich ' + dn(c.d) + ' meldet sich jemand freiwillig als Hitzepat:in.'; } },
    d_helfen: { r: 'DEPT', n: 'Anderen helfen', c: 0, min: 3, d: 'Du zeigst anderen, wie es geht. Senkt Nicht-Können bei deinem Partner.', fx: (S, c) => { adj(S, [c.d], 'K', -7 * c.s); return null; } },
    l_vor: { r: 'LEAD', n: 'Ansage: „Wir sind dabei, ich gehe voran“', c: 0, d: 'Du stellst dich sichtbar hinter das Hitzenetz. Senkt Nicht-Wollen und Nicht-Dürfen bei deinem Partner.', fx: (S, c) => { adj(S, [c.d], 'O', -10); adj(S, [c.d], 'D', -10); return 'Die Leitung im Bereich ' + dn(c.d) + ' stellt sich sichtbar hinter das Hitzenetz.'; } },
    l_schutz: { r: 'LEAD', n: 'Team schützen: „Erst das Tagesgeschäft“', c: 0, d: 'Du hältst deinen Leuten den Rücken frei. Dort steigt das Nicht-Dürfen.', fx: (S, c) => { adj(S, [c.d], 'D', 12); adj(S, [c.d], 'O', 4); return 'Die Leitung im Bereich ' + dn(c.d) + ' sagt: erst das Tagesgeschäft.'; } }
  };

  function vereinbarung(S, auto) {
    S.f.bv = true; S.f.bvSafe = !!(S.f.rechte || S.f.regeln || S.f.zusage);
    adj(S, OPS, 'D', -18); T(S, S.f.bvSafe ? 8 : -4);
    if (auto) return 'Der Seniorenbeirat unterschreibt die Vereinbarung zum Hitzenetz, nachdem Sicherungen vorliegen.';
    return S.f.bvSafe ? 'Die Vereinbarung zum Hitzenetz ist unterschrieben, mit echten Sicherungen.' : 'Die Vereinbarung ist unterschrieben, aber ohne Sicherungen. Im Seniorentreff wird gemurrt.';
  }

  /* -------------------------------------------------------------- Ereignisse */
  const RN = [null,
    { w: 'Mitte Mai', ph: 'Auftauen', t: 'Zuhören' },
    { w: 'Ende Mai', ph: 'Auftauen', t: 'Regeln und Vertrauen' },
    { w: 'Anfang Juni', ph: 'Verändern', t: 'Wer steigt zuerst ein?' },
    { w: 'Mitte Juni', ph: 'Verändern', t: 'Die erste Panne' },
    { w: 'Anfang Juli', ph: 'Verändern', t: 'Die erste Hitzewelle' },
    { w: 'Ende Juli', ph: 'Einfrieren', t: 'Verankern' }];

  const EV = [null,
    S => ({ titel: 'Amtsblatt, Seite 7, unten rechts', text: '„Die Stadt Lindenau baut ein Hitzenetz für allein lebende Seniorinnen und Senioren auf. Partner aus Vereinen, Pflege und Praxen werden gebeten, sich zu beteiligen. Bis Juli sollen 80 % aktiv sein. Weitere Informationen folgen.“ Gelesen haben es vier Menschen. Einer davon ist der Bürgermeister.', folge: 'Die Sommerwache ist erst Anfang Juni bereit. Jetzt geht es darum, herauszufinden, was die Partner wirklich bewegt.' }),
    S => { if (S.f.zusage || S.f.rechte) return { titel: 'Ein Gerücht verpufft', text: 'Beim Bäcker heißt es, die KI verkaufe die Adressen der Senioren an Hörgeräteakustiker. Es hält sich nicht: Die Zusagen und die datensparsame Bauweise sind bekannt.', folge: 'Keine Auswirkung. Frühe Klarheit zahlt sich aus.' }; adj(S, ['NH'], 'O', 8); adj(S, ['PF'], 'D', 6); adj(S, OPS, 'D', 4); return { titel: 'Gerücht: „Die KI verkauft Seniorenadressen“', text: 'Beim Bäcker heißt es, die Stadt sammle Adressen allein lebender Senioren, und eine KI verkaufe sie weiter. Drei Seniorinnen lassen sich von der Liste streichen, bevor es sie überhaupt gibt.', folge: 'Nicht-Wollen in der Nachbarschaft steigt, überall wächst die Unsicherheit, was erlaubt ist.' }; },
    S => { if (S.f.zeit) return { titel: 'Die Sommerwache ist bereit, die Pfingstferien auch', text: 'Die Sommerwache ist einsatzbereit. Gleichzeitig sind Pfingstferien, viele Helfer:innen sind verreist. Weil Bauhof-Stunden und Pauschalen freigegeben sind, springen andere ein.', folge: 'Ab jetzt kann die Koordinatorin Partner einsteigen lassen. Wer zu viele auf einmal nimmt, überlastet die Unterstützung.' }; adj(S, ['NH', 'JV'], 'D', 10); return { titel: 'Die Sommerwache ist bereit, die Pfingstferien auch', text: 'Die Sommerwache ist einsatzbereit. Gleichzeitig sind Pfingstferien, die Hälfte der Helfer:innen ist verreist. „Wer soll das jetzt machen?“ ist der Satz der Woche.', folge: 'Nicht-Dürfen steigt in Nachbarschaft und Jugend (keine Zeit). Ab jetzt können Partner einsteigen.' }; },
    S => { S.f.panne = true; const l = liveOps(S); const wo = l.length ? 'im Bereich ' + dn(l[0]) : 'im Testlauf'; if (S.f.poki) { T(S, -2); return { titel: 'Panne abgefangen', text: 'Die Sommerwache schlägt ' + wo + ' das Rathausfoyer als kühlen Ort vor. Am Samstag ist es geschlossen. Die prüfende Helferin bemerkt es und ändert den Ort, bevor die Nachricht rausgeht.', folge: 'Kaum Schaden. Die menschliche Prüfung hat gewirkt.' }; } const loss = S.f.rollback ? -6 : -12; T(S, loss); adj(S, l.length ? l : OPS, 'O', 8); return { titel: 'Panne: drei Senioren vor verschlossener Tür', text: 'Die Sommerwache schickt ' + wo + ' drei Senioren ins Rathausfoyer als kühlen Ort. Es ist Samstag, das Foyer ist zu. Sie warten eine halbe Stunde in der Sonne, bis ein Nachbar sie mitnimmt. Die Zeitung berichtet.', folge: 'Das Vertrauen sinkt' + (S.f.rollback ? ' (dank Plan B nur halb so stark)' : '') + ', das Nicht-Wollen steigt.' }; },
    S => { const tx = [], fo = []; if (!S.f.migr) { Qd(S, -12); T(S, -6); tx.push('35 Grad. Die Sommerwache nennt Trinkbrunnen, die abgestellt sind, und Öffnungszeiten von letztem Jahr. „Dem kann man nicht trauen.“'); fo.push('Verlässlichkeit und Vertrauen sinken (kühle Orte wurden nie erfasst)'); } if (S.f.keyUsers < 2) { S.f.capMinus = 8; tx.push('Yusuf liegt mit Grippe im Bett, und sonst kennt sich niemand aus. Anrufe bleiben liegen.'); fo.push('die Unterstützung sinkt in dieser Runde (zu wenige Hitzepat:innen)'); } if (!tx.length) return { titel: 'Erste Hitzewelle: 35 Grad, und das Netz hält', text: 'Die Daten stimmen, bei jedem Partner gibt es Hitzepat:innen. Bis mittags haben alle Angemeldeten einen Anruf bekommen.', folge: 'Keine Störung. Gute Vorbereitung ist unsichtbar, wenn sie wirkt.' }; return { titel: 'Erste Hitzewelle: Es knirscht', text: tx.join(' '), folge: fo.join('; ') + '.' }; },
    S => { if (S.T >= 55) return { titel: 'Nach der Hitzewelle', text: 'Die Temperaturen sinken, die Aufmerksamkeit auch. Weil das Vertrauen in der Stadt stabil ist, bleiben die meisten Partner dabei.', folge: 'Letzte Runde. Was jetzt nicht verankert wird, ist im nächsten Sommer weg: alte Listen, Dank, sichtbare Erfolge.' }; adj(S, liveOps(S), 'O', 7); return { titel: 'Nach der Hitzewelle', text: 'Die Temperaturen sinken, die Aufmerksamkeit auch. Bei den Partnern tauchen die alten Telefonlisten wieder auf.', folge: 'Bei niedrigem Vertrauen rutschen Partner zurück: Das Nicht-Wollen steigt. Letzte Runde zum Verankern.' }; }
  ];

  const MOD = [null,
    { lage: 'Lest den Amtsblatt-Text vor. Frage in die Runde: „Wie hast du in deiner Rolle davon erfahren, und was war dein erster Gedanke?“ Die Partnerrollen antworten in ihrer Rolle, ohne ihr eigentliches Problem zu nennen.', aktion: 'Das Hitze-Team sollte jetzt zuhören statt handeln. Wer sofort übt, übt am Problem vorbei.', ergebnis: 'Frage ans Hitze-Team: „Was wisst ihr jetzt, was vermutet ihr nur?“' },
    { lage: 'Bürgerversammlung: Das Hitze-Team stellt sich drei Minuten den Fragen der Stadt. Wer weicht aus?', aktion: 'Hinweis: Regeln und Zusagen vor dem Einstieg sind günstig. Nachher sind sie teuer.', ergebnis: 'Wurde das Warum erklärt? Gibt es eine Vereinbarung mit dem Seniorenbeirat?' },
    { lage: 'Die Schlüsselfrage: Welcher Partner steigt zuerst ein und warum? Die Partner dürfen widersprechen.', aktion: 'Die Koordinatorin lässt Partner einsteigen. Der Seniorenbeirat kann aussetzen.', ergebnis: 'Frage: „Warum dieser Partner zuerst?“ Einen Partner mit hoher Hürde einsteigen zu lassen, heißt ihn zu überrollen.' },
    { lage: 'Krisengespräch zur Panne: Was sagt die Stadt der Zeitung, was den Senioren? Lass den Bürgermeister eine Botschaft formulieren.', aktion: 'Weitermachen oder anhalten? Druck auf die Vereine ist jetzt verlockend.', ergebnis: 'Frage: „Woran habt ihr festgemacht, ob es weitergeht?“' },
    { lage: 'Frage an die Partner: „Was hat sich für dich seit Mai verändert?“ Achte auf die Veränderungskurve.', aktion: 'Letzte Chance für späte Einstiege. Wer erst jetzt einsteigt, schafft die Zahl kaum noch.', ergebnis: 'Vergleich: Wo wird wirklich mitgemacht, wo steht man nur auf der Liste?' },
    { lage: 'Verankern: „Woran merkt man im nächsten Mai, dass das Hitzenetz bleibt?“ Sammelt drei Verankerungen.', aktion: 'Die alte Telefonliste einstellen ist jetzt die große Entscheidung des Bürgermeisters.', ergebnis: 'Danach folgt die Auflösung mit allen verdeckten Hürden.' }
  ];

  const HINTS = [null,
    'Hör zu, bevor du handelst. Sei mit den Partnern unterwegs, frag nach. Niemand sagt dir die Ursache direkt.',
    'Jetzt ist die Zeit für das Warum, für Regeln und Zusagen. Stimmt euch im Hitze-Team ab. Das Budget ist knapp.',
    'Die Sommerwache ist bereit. Wer steigt zuerst ein? Einen Partner mit hoher Hürde einsteigen zu lassen, heißt ihn zu überrollen.',
    'Nach der Panne schaut die Stadt auf euch. Passt jede Maßnahme zur Ursache?',
    'Wer jetzt nicht einsteigt, schafft es bis Ende Juli kaum noch. Reicht die Unterstützung bei 35 Grad?',
    'Verankern: alte Listen, Dank, sichtbare Erfolge. Was jetzt nicht gesichert ist, fehlt im nächsten Sommer.'];

  return {
    id: 'hitzenetz', titel: 'Hitzenetz Lindenau', icon: '🌡️', feld: 'Klimaanpassung · Kommune · Ehrenamt',
    teaser: 'Eine Kleinstadt ohne Klimamanager, 300 allein lebende Senioren, ein KI-Helfer. Zehn Wochen bis zur ersten Hitzewelle.',
    GOAL, EFF: 0.86, START_BUDGET: 38, POT: 1.27, WMAX: 0.65, T0: 50, Q0: 55,
    DEPTS, STAB: 'HT', QUOTES, ROLES, ROLE_ORDER, MERGE, EXTRA_NAMES, EXTRA_DEPTS, NEUTRAL: ['IS'],
    EXTRA: { titel: 'Partner:in', wer: 'Du bist seit einigen Jahren im Bereich {name} aktiv. Vom Hitzenetz hast du über drei Ecken gehört.', bord: 'Du gehst an Bord, wenn diese Hürde bei deinem Partner spürbar kleiner geworden ist.' },
    A, RN, EV, MOD, HINTS,
    PRIO: { IS: 0, BM: 1, DP: 2, YA: 3, LV: 5, NB: 6, CT: 7, LEAD: 8, DEPT: 9 },
    GRP: { NB: 'Koordination', BM: 'Bürgermeister', YA: 'Digitalwerkstatt', LV: 'Quartiersmanagement', DP: 'Datenschutz', IS: 'Seniorenbeirat', CT: 'Für alle im Hitze-Team', LEAD: 'Als Leitung deines Partners', DEPT: 'Dein Verhalten in dieser Runde' },
    LIVE_ROLE: 'NB', LIVE_FROM: 3, STOP_ACTION: 'is_stopp', OVERRUN: 70,
    QUIET: { d_test: 'Partner:innen machen in der Sommerwache ernsthaft mit.', d_liste: 'Partner:innen führen ihre eigene Telefonliste weiter.', d_helfen: 'Partner:innen helfen anderen.' },
    flags: () => ({ zusage: false, rechte: false, regeln: false, dsfa: false, bv: false, bvSafe: false, rollback: false, poki: false, migr: false, zeit: false, alt: false, keyUsers: 0, hyper: false, druck: false, capMinus: 0, budgetPlus: false, volunteer: {}, overrun: {}, panne: false }),
    hooks: {
      onRoundStart(S) { S.f.hyper = false; S.f.druck = false; S.f.capMinus = 0; },
      afterActions(S, say) {
        const hasIS = S.order.some(pid => S.players[pid].role === 'IS');
        if (!S.f.bv && !hasIS && (S.f.rechte || S.f.regeln || S.f.zusage)) say(vereinbarung(S, true), 'act');
        if (!S.f.bv) OPS.forEach(id => { S.d[id].b.D = Math.max(S.d[id].b.D, 35); });
      },
      beforeFirstLive(S) { S.f.dsfaBeforeLive = !!S.f.dsfa; },
      cap: S => 14 + 8 * S.f.keyUsers + (S.f.hyper ? 20 : 0) - S.f.capMinus,
      capBase: S => 14 + 8 * S.f.keyUsers,
      targetMod(S, id, t, n) { t *= (S.f.alt ? 1 : 0.82); if (S.f.druck) t += 0.14 * n; return t; },
      afterUsage(S, say) { if (S.f.druck) say('Nach der Druck-Ansage melden sich mehr an. Wie viel davon echte Beteiligung ist, zeigt die nächste Runde.', 'bad'); }
    },
    outcome(S) {
      const u = total(S);
      if (u >= GOAL && S.T >= 50) return { k: 'win', titel: 'Lindenau hält zusammen', text: u + ' von 70 Partnern sind im Hitzenetz aktiv, und die Stadt vertraut ihm. Bei der nächsten Hitzewelle klingelt bei jedem allein lebenden Menschen das Telefon.' };
      if (u >= GOAL) return { k: 'mid', titel: 'Ziel erreicht, aber unter Druck', text: u + ' von 70 sind dabei. Das Vertrauen liegt aber nur bei ' + S.T + '. Wer sich gedrängt fühlt, ist im nächsten Sommer nicht mehr da.' };
      if (u >= 46) return { k: 'mid', titel: 'Knapp verfehlt', text: u + ' von 70 sind aktiv. Es fehlten ' + (GOAL - u) + ' Partner:innen. In der Auflösung seht ihr, welche Hürde stehen geblieben ist.' };
      return { k: 'lose', titel: 'Das Netz hat Löcher', text: 'Nur ' + u + ' von 70 sind aktiv. Die Technik war da, aber die Menschen wurden nicht mitgenommen.' };
    },
    TXT: {
      produkt: 'Sommerwache', org: 'Stadt Lindenau', einheit: 'Partnergruppe', einheiten: 'Partner',
      menschen: 'Partner:innen', team: 'Hitze-Team', zeitraum: 'zehn Wochen',
      users: 'Aktiv im Hitzenetz', usersShort: 'sind im Hitzenetz aktiv', T: 'Vertrauen in der Stadt', Q: 'Verlässlichkeit der Sommerwache',
      live: 'eingestiegen', notLive: 'noch nicht eingestiegen', liveVerb: 'Eingestiegen', overrunVerb: 'ist eingestiegen', stopNoun: 'r Einstieg',
      liveGroup: 'Einstieg von Partnern (deine Entscheidung als Koordinatorin)', liveHelp: 'Welche Partner steigen in dieser Runde in die Sommerwache ein?',
      support: 'Support im Hitze-Team', qLow: 'Die Sommerwache liegt immer wieder daneben. Bei den eingestiegenen Partnern wachsen Frust und Unsicherheit.',
      haltungFrage: 'Deine Haltung zum Hitzenetz in dieser Runde', testAct: 'd_test'
    },
    FLAGS: [['bv', 'Vereinbarung Seniorenbeirat'], ['zusage', 'Zusage: nur mit Einwilligung'], ['rechte', 'Datensparsam gebaut'], ['regeln', 'Regeln auf einer Seite'], ['dsfa', 'Datenschutz-Folgenabschätzung'], ['poki', 'Mensch prüft jede Warnung'], ['migr', 'Kühle Orte erfasst'], ['rollback', 'Plan B auf Papier'], ['zeit', 'Stunden & Pauschale'], ['keyUsers', 'Hitzepat:innen'], ['alt', 'Alte Liste eingestellt']],
    INTRO: [
      '<b>Lindenau</b> hat 8.000 Einwohner, davon leben rund 300 Seniorinnen und Senioren allein. Im letzten August musste der Rettungsdienst 14 Mal wegen Hitze ausrücken. Einen Klimamanager gibt es nicht, nur eine engagierte Lehrerin, einen Bürgermeister und viele Vereine.',
      'Die VHS-Digitalwerkstatt hat die <b>„Sommerwache“</b> gebaut: Sie liest die Hitzewarnungen, plant eine Anrufkette, kennt kühle Orte und übersetzt Hitzetipps in Leichte Sprache. <b>Bis Ende Juli sollen mindestens 80 % der Partner (56 von 70) im Hitzenetz aktiv sein.</b>'
    ],
    STORY: {
      mensch: 'Nora, Lehrerin und ehrenamtliche Klimakoordinatorin, Irmgard (79) vom Seniorenbeirat und 70 Menschen aus Vereinen, Pflege und Praxen.',
      nebel: 'Hitzewarnungen als PDF, unklare Zuständigkeiten, Sorge um Seniorendaten und die Frage, ob ein Computer Nachbarschaft ersetzt.',
      ki: 'Die Sommerwache liest Warnungen, plant die Anrufkette, kennt kühle Orte und übersetzt in Leichte Sprache und sechs Sprachen.',
      entscheidet: 'Menschen rufen an, prüfen jeden Ort und jede Warnung und entscheiden selbst, ob sie auf die Liste wollen.',
      wirkung: 'Bei 35 Grad klingelt bei jedem allein lebenden Menschen bis mittags das Telefon.',
      werkzeug: 'Ein Hitzeplan auf einer Seite und eine Checkliste für kühle Orte, die jede Kommune übernehmen kann.'
    },
    RETRO: [
      'An welcher Stelle hat eine Maßnahme <b>nicht zur Ursache gepasst</b>? Woran hättet ihr es merken können?',
      'Partner:innen: Wann habt ihr euch <b>gefragt gefühlt</b>, wann verplant?',
      'Was ist in einem <b>Netzwerk ohne Weisungsrecht</b> anders als in einer Firma?',
      'Welche Rolle spielte die <b>menschliche Prüfung</b> der KI-Auskünfte?',
      'Wer müsste in <b>eurer eigenen Stadt</b> an diesem Tisch sitzen?'
    ],
    WORLD: {
      // Stadtmitte von Lindenau
      umgebung: 'stadt', palette: { sky: '#b9d9f0', land: '#9ab873', boden: '#a39d90', pflaster: '#d2cab9', accent: '#ff7a45' },
      mitte: { name: 'VHS · Sommerwache', kleid: '#3a5b8c', wand: '#efe6d4' },
      orte: {
        NH: { typ: 'haeuser', kleid: '#a86f4d' },
        PF: { typ: 'laden', wand: '#eef3f5', markise: '#3d8fd1', kleid: '#e9eef2', props: ['autos'], fahrzeug: '#f4f4f1' },
        TR: { typ: 'pavillon', wand: '#c96a3a', kleid: '#8a6f9c', props: ['tische'], ware: ['#f4f4f1'] },
        RH: { typ: 'rathaus', kleid: '#5a6470', props: ['vans'], fahrzeug: '#f08a24' },
        AP: { typ: 'laden', kreuz: 1, markise: '#19a34a', kleid: '#f2f4f5' },
        JV: { typ: 'sport', boden: '#b9c7a5', kleid: '#d23f3f' }
      }
    }
  };
});
