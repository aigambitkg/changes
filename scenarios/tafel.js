/* Szenario „Korbi kommt“ – ein Tafel-Verein führt einen lokalen KI-Assistenten ein
 * Bezug zu den Themen für 2027: KI-Kluft und erste KI-Richtlinie im Verein (48), Green AI offline (45),
 * Lebensmittelverschwendung (27), Ehrenamt unter Druck (36).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.Engine.register(factory);
})(this, function (K) {
  'use strict';
  const { adj, T, Qd, insight, live, liveOps, total, pct, maxB } = K;
  const BN = K.BN, BHELP = K.BHELP;

  const GOAL = 51;
  const DEPTS = {
    FA: { name: 'Fahrdienst (Abholtouren)', kurz: 'Fahrdienst', icon: '🚐', n: 14, b: [45, 55, 65, 40] },
    SO: { name: 'Sortierung & Lager', kurz: 'Lager', icon: '🥕', n: 12, b: [55, 45, 35, 65] },
    AG: { name: 'Ausgabe', kurz: 'Ausgabe', icon: '🧺', n: 16, b: [70, 40, 55, 30] },
    KB: { name: 'Beratung & Sprachhilfe', kurz: 'Beratung', icon: '🗣️', n: 6, b: [40, 45, 35, 75] },
    SP: { name: 'Spenden & Öffentlichkeit', kurz: 'Spenden', icon: '📣', n: 5, b: [30, 35, 20, 25] },
    JU: { name: 'Junge Ehrenamtliche', kurz: 'Junge', icon: '🎒', n: 7, b: [70, 15, 30, 45] },
    VS: { name: 'Vorstand & Koordination', kurz: 'Vorstand', icon: '🧭', n: 4, b: [15, 25, 15, 15] }
  };
  const ALL = Object.keys(DEPTS);
  const OPS = ALL.filter(x => x !== 'VS');
  const dn = id => DEPTS[id].kurz;

  const QUOTES = {
    FA: { W: '„Was soll eine KI über den Edeka in der Hauptstraße wissen, was ich nicht weiß?“', K: '„Ich hab ein Klapphandy. Und die Buchstaben sind mir zu klein.“', O: '„Die Marktleiter kennen mich seit zwanzig Jahren. Die geben ihr Brot mir, nicht einem Computer.“', D: '„Fahrtkosten zahle ich jetzt schon selbst. Und Datenvolumen hab ich keins.“' },
    SO: { W: '„Was hat das Ding mit Kisten schleppen zu tun?“', K: '„Wo tippe ich das ein, mit Handschuhen am Kühlregal?“', O: '„Wir wiegen seit Jahren auf Zuruf. Klappt doch.“', D: '„Im Kühlraum ist kein Gerät erlaubt, Hygiene. Und einen Laptop haben wir nicht.“' },
    AG: { W: '„Entscheidet jetzt die KI, wer was bekommt? Uns hat niemand etwas gesagt.“', K: '„Wenn die Schlange bis auf die Straße geht, probiere ich nichts Neues aus.“', O: '„Die Leute, die zu uns kommen, sind Menschen, keine Datensätze. Das ist eine Frage der Würde.“', D: '„Sollen wir jetzt Namen eintippen? Das dürfen wir doch gar nicht.“' },
    KB: { W: '„Übersetzt die KI dann auch Bescheide?“', K: '„Ich weiß nicht, wie ich ihr eine Frage stelle.“', O: '„Ob das Vertrauen schafft, wenn eine Maschine übersetzt?“', D: '„Das sind Sozialdaten. Ohne klare Regeln gebe ich da nichts ein.“' },
    SP: { W: '„Erzählt uns früher davon, dann können wir es Spendern zeigen.“', K: '„Die Auswertung müsste uns einmal jemand zeigen.“', O: '„Super Idee! Endlich können wir zeigen, wie viel wir retten.“', D: '„Dürfen wir Zahlen daraus veröffentlichen?“' },
    JU: { W: '„Was für eine KI? In unserer Gruppe hat das keiner mitbekommen.“', K: '„Läuft das auch am Handy? Dann easy.“', O: '„Wenn es nicht nervt, warum nicht.“', D: '„Wir sind nur samstags da, und die Schichten werden immer noch auf Papier verteilt.“' },
    VS: { W: '„Wir kennen den Plan.“', K: '„Wir üben noch.“', O: '„Wir stehen dahinter.“', D: '„Keine Hürden.“' }
  };

  const ROLES = {
    KO: { team: 'change', dept: 'VS', titel: 'Koordinatorin (Projektleitung)', person: 'Aylin Demir', icon: '🧭',
      wer: 'Du bist eine der zwei Hauptamtlichen. Du koordinierst 64 Ehrenamtliche, die niemand anweisen kann. Du führst Korbi ein.',
      auftrag: 'Finde heraus, was die Gruppen wirklich bremst, und sorge dafür, dass jede Maßnahme zur Ursache passt. Ab Woche 4 entscheidest du, welche Gruppen mit Korbi starten.',
      tipp: 'Ehrenamtliche gehen nicht, sie bleiben einfach weg. Frag nach, bevor du etwas verordnest.',
      ziele: [{ t: 'Mindestens 51 von 64 Ehrenamtlichen arbeiten mit Korbi.', f: S => total(S) >= GOAL }, { t: 'Das Vertrauen im Verein liegt am Ende bei mindestens 55.', f: S => S.T >= 55 }] },
    VO: { team: 'change', dept: 'VS', titel: 'Vorsitzender (Sponsor)', person: 'Gerd Wallner, 72', icon: '👴',
      wer: 'Du leitest den Verein seit 18 Jahren. Die Lebensmittelspenden werden weniger planbar, und es fehlen Fahrer. Deine Enkelin hat dich auf Korbi gebracht.',
      auftrag: 'Du gibst Geld, Zeit und Zusagen. Dein Wort hat im Verein großes Gewicht. Druck wirkt kurz, aber Ehrenamtliche verzeihen ihn selten.',
      tipp: 'Sichtbares Vorbild ist dein stärkster Hebel. Ein gebrochenes Versprechen der teuerste Fehler.',
      ziele: [{ t: 'Mindestens 51 von 64 arbeiten mit Korbi.', f: S => total(S) >= GOAL }, { t: 'Du bist ohne Stiftungsgeld ausgekommen.', f: S => !S.f.budgetPlus }] },
    DI: { team: 'change', dept: 'VS', titel: 'Digital-Ehrenamt', person: 'Lea Wallner, 19', icon: '💻',
      wer: 'Du studierst Informatik und hast Korbi aufgesetzt: ein kleines KI-Modell, das offline auf drei gespendeten Laptops läuft. Keine Cloud, Strom vom Vereinsdach.',
      auftrag: 'Du machst Korbi verlässlich, einfach und sicher. Du entscheidest, ob du neue Funktionen baust oder erst stabilisierst.',
      tipp: 'Eine falsche Tourenplanung kostet Lebensmittel und Vertrauen. Lass Menschen die letzte Entscheidung.',
      ziele: [{ t: 'Die Verlässlichkeit von Korbi liegt am Ende bei mindestens 65.', f: S => S.Q >= 65 }, { t: 'Korbi war abgesichert, bevor eine Panne passierte.', f: S => !!S.f.kiBeforePanne }] },
    EK: { team: 'change', dept: 'VS', titel: 'Ehrenamtskoordination', person: 'Sabine Roth', icon: '🤝',
      wer: 'Du kümmerst dich um Gewinnung, Einarbeitung und Dank. Du weißt, wer wann kann und wer kurz vorm Aufhören ist.',
      auftrag: 'Du sorgst dafür, dass alle es können und sich wertgeschätzt fühlen: Tandems, Pat:innen, Kärtchen in Großschrift.',
      tipp: 'Üben hilft nur bei Nicht-Können. Wer nicht will, kommt zum Üben gar nicht erst.',
      ziele: [{ t: 'Mindestens drei Pat:innen sind benannt.', f: S => S.f.keyUsers >= 3 }, { t: 'Keine Gruppe wurde überrollt.', f: S => !Object.keys(S.f.overrun).length }] },
    DS: { team: 'change', dept: 'VS', titel: 'Datenschutz (Landesverband)', person: 'Samuel Okafor', icon: '🛡️',
      wer: 'Du berätst vom Landesverband aus mehrere Tafeln. Kund:innendaten sind Sozialdaten, da schaust du genau hin.',
      auftrag: 'Du sorgst für klare, einfache Regeln, damit alle wissen, was in Korbi darf und was nicht.',
      tipp: 'Regeln vor dem Start sind günstig. Nachher sind sie teuer.',
      ziele: [{ t: 'Der Datenschutz-Check lag vor dem ersten Start vor.', f: S => S.f.dsfaBeforeLive === true }, { t: 'Die KI-Richtlinie wurde beschlossen.', f: S => !!S.f.bv }] },
    MV: { team: 'change', dept: 'VS', titel: 'Sprecher der Ehrenamtlichen', person: 'Hans-Peter Kühn', icon: '⚖️',
      wer: 'Die Ehrenamtlichen haben dich gewählt. Ohne Beschluss der Mitgliederversammlung gibt es keine verbindliche KI-Richtlinie.',
      auftrag: 'Du vertrittst die Ehrenamtlichen. Du kannst die Richtlinie zur Abstimmung bringen, einen Start aussetzen lassen oder Sorgen sammeln.',
      tipp: 'Bring die Richtlinie nur mit echten Sicherungen zur Abstimmung: offline, klare Regeln oder eine Zusage des Vorstands.',
      ziele: [{ t: 'Die Richtlinie wurde mit echten Sicherungen beschlossen.', f: S => !!S.f.bvSafe }, { t: 'Keine Gruppe wurde überrollt.', f: S => !Object.keys(S.f.overrun).length }] },
    TC: { team: 'dept', dept: 'FA', lead: 1, bar: 'O', titel: 'Tourenchef Fahrdienst', person: 'Klaus Meier', icon: '🚐',
      wer: 'Du fährst seit 20 Jahren jeden Dienstag die Märkte ab. Du kennst jeden Marktleiter beim Vornamen.',
      problem: 'Du hast Sorge, dass deine Beziehungen nichts mehr zählen und ein Programm dir sagt, wohin du fährst. Wofür braucht man dann noch Fahrer?',
      saetze: ['„Die geben ihr Brot mir, nicht einem Computer.“', '„Und wenn Korbi sich verrechnet, stehe ich vor leeren Regalen.“'],
      bord: 'Du gehst an Bord, wenn du spürst, dass deine Erfahrung zählt und du die Tour am Ende selbst bestätigst.' },
    RF: { team: 'dept', dept: 'FA', bar: 'K', titel: 'Fahrerin', person: 'Renate Fuchs', icon: '🚐',
      wer: 'Du bist 68 und fährst seit der Rente. Ein Smartphone hast du von deinem Sohn, benutzt es aber kaum.',
      problem: 'Du traust dir die Bedienung nicht zu. Die Schrift ist zu klein, und du willst dich nicht blamieren.',
      saetze: ['„Ich bin da nicht so fit. Das sollen die Jungen machen.“', '„Muss ich das am Steuer bedienen?“'],
      bord: 'Du gehst an Bord, wenn es einfach genug ist und jemand es dir in Ruhe zeigt.' },
    LL: { team: 'dept', dept: 'SO', lead: 1, bar: 'D', titel: 'Lagerleiterin', person: 'Dragana Ilić', icon: '🥕',
      wer: 'Du hältst Lager und Kühlraum in Ordnung. Das Gesundheitsamt kommt unangemeldet.',
      problem: 'Im Lager gibt es kein Gerät, im Kühlraum ist keins erlaubt, und für zusätzliche Eingaben hat niemand Zeit eingeplant.',
      saetze: ['„Mit Handschuhen am Kühlregal tippe ich nichts.“', '„Wenn das Gesundheitsamt kommt, will ich keinen Laptop zwischen den Kisten.“'],
      bord: 'Du gehst an Bord, wenn es ein passendes Gerät am richtigen Ort gibt und klar ist, was erlaubt ist.' },
    AB: { team: 'dept', dept: 'AG', lead: 1, bar: 'O', titel: 'Leiter der Ausgabe', person: 'Matthias Berg', icon: '🧺',
      wer: 'Du organisierst die Ausgabe an drei Tagen. Dir ist wichtig, dass niemand sich wie eine Nummer fühlt.',
      problem: 'Du fürchtest, dass mit Korbi Menschen zu Datensätzen werden und am Ende eine Maschine über Bedürftige entscheidet.',
      saetze: ['„Das ist eine Frage der Würde.“', '„Wer garantiert mir, dass da keine Listen über unsere Kund:innen entstehen?“'],
      bord: 'Du gehst an Bord, wenn verbindlich klar ist, dass Menschen entscheiden und Korbi nur Touren und Mengen plant.' },
    FY: { team: 'dept', dept: 'AG', bar: 'W', titel: 'Ehrenamtliche in der Ausgabe', person: 'Fatma Yıldız', icon: '🧺',
      wer: 'Du hilfst donnerstags bei der Ausgabe. Von Korbi hast du nur über die WhatsApp-Gruppe gehört.',
      problem: 'Dir hat niemand erklärt, was Korbi ist, was sich für die Ausgabe ändert und ab wann.',
      saetze: ['„Ich hab nur gehört, dass jetzt eine KI kommt. Was macht die denn?“', '„Muss ich dafür was lernen?“'],
      bord: 'Du gehst an Bord, wenn dir jemand in einfachen Worten erklärt, was sich für dich ändert.' },
    UL: { team: 'dept', dept: 'KB', bar: 'D', titel: 'Beraterin & Sprachhilfe', person: 'Ute Lang', icon: '🗣️',
      wer: 'Du hilfst Kund:innen bei Anträgen und übersetzt aus dem Arabischen. Korbi könnte dir viel abnehmen.',
      problem: 'Du hast mit Sozialdaten zu tun. Solange niemand regelt, was in die KI darf, fasst du sie nicht an.',
      saetze: ['„Ohne Regel gebe ich da nichts ein.“', '„Wo landen die Texte eigentlich?“'],
      bord: 'Du gehst an Bord, wenn klar geregelt ist, was in Korbi darf, und die Daten das Haus nicht verlassen.' },
    BO: { team: 'dept', dept: 'JU', bar: 'W', titel: 'Junger Ehrenamtlicher', person: 'Ben Okoro, 17', icon: '🎒',
      wer: 'Du hilfst samstags mit deinem Freundeskreis. Ihr seid über die Schule gekommen.',
      problem: 'In eurer Gruppe weiß niemand, dass es Korbi gibt. Die Infos gehen per Aushang raus, den ihr nie seht.',
      saetze: ['„Welche KI? Davon hat uns keiner was gesagt.“', '„Schickt uns das doch einfach aufs Handy.“'],
      bord: 'Du gehst an Bord, sobald dich die Info dort erreicht, wo du sie liest.' },
    JH: { team: 'dept', dept: 'SP', bar: 'O', titel: 'Spenden & Öffentlichkeit', person: 'Jule Hartmann', icon: '📣',
      problem: 'Du bist Befürworterin. Aber ohne saubere Mengen aus dem Lager kannst du Spendern nicht zeigen, was gerettet wird.',
      wer: 'Du schreibst Newsletter und betreust Spender:innen.',
      saetze: ['„Wenn das Lager nichts einträgt, habe ich keine Zahlen.“', '„Ich helfe gern beim Erklären.“'],
      bord: 'Du bist an Bord. Hilf anderen und erzähle weiter, was gut läuft.' }
  };
  const ROLE_ORDER = ['KO', 'TC', 'VO', 'AB', 'DI', 'LL', 'MV', 'BO', 'EK', 'UL', 'DS', 'RF', 'FY', 'JH'];
  const MERGE = ['VO', 'DI', 'EK', 'DS'];
  const EXTRA_NAMES = ['Inge Sommer', 'Ali Hassan', 'Moritz Krüger', 'Elke Brandl', 'Svetlana Kim', 'Rolf Jansen', 'Mia Lorenz', 'Dieter Haas', 'Amira Saleh', 'Gisela Ott', 'Tobias Kern', 'Hülya Arslan', 'Paul Winter', 'Marta Nowak', 'Jonas Fink', 'Brigitte Lutz'];
  const EXTRA_DEPTS = ['AG', 'FA', 'SO', 'JU', 'KB'];

  /* --------------------------------------------------------------- Maßnahmen */
  const A = {
    ct_mit: { r: 'CT', n: 'Mitanpacken: eine Schicht in einer Gruppe mitarbeiten', c: 0, tg: 1, d: 'Kostet nur Zeit. Beim Kistenschleppen erfährst du die vermutlich größte Hürde. Senkt etwas Nicht-Wollen und Nicht-Wissen.', fx: (S, c) => { adj(S, [c.t], 'O', -3 * c.m); adj(S, [c.t], 'W', -2 * c.m); insight(S, c.t, false); return 'Schicht mitgearbeitet im Bereich ' + dn(c.t) + '. Eine neue Erkenntnis liegt vor.'; } },
    ko_gespr: { r: 'KO', n: 'Einzelgespräche führen', c: 1, tg: 1, d: 'Vollständiges Bild aller vier Hürden einer Gruppe, mit O-Ton.', fx: (S, c) => { adj(S, [c.t], 'O', -4 * c.m); adj(S, [c.t], 'W', -4 * c.m); insight(S, c.t, true); return 'Gespräche im Bereich ' + dn(c.t) + ' geführt. Das Hürdenprofil liegt vor.'; } },
    ko_komm: { r: 'KO', n: 'Erklären, wo die Gruppe es liest (Aushang, Sprachnachricht, Gruppenchat)', c: 2, tg: 1, d: 'Was ändert sich für genau diese Gruppe, ab wann, wozu? Wirkt stark auf Nicht-Wissen.', fx: (S, c) => { adj(S, [c.t], 'W', -26 * c.m); return dn(c.t) + ' weiß jetzt, was sich konkret ändert.'; } },
    ko_werk: { r: 'KO', n: 'Werkstatt: „Was soll Korbi für euch können?“', c: 3, tg: 1, d: 'Die Gruppe gestaltet mit. Wirkt stark auf Nicht-Wollen.', fx: (S, c) => { adj(S, [c.t], 'O', -22 * c.m); adj(S, [c.t], 'W', -8 * c.m); T(S, 2); return dn(c.t) + ' wurde gefragt und gehört. Das Nicht-Wollen sinkt.'; } },
    ko_erfolg: { r: 'KO', n: 'Gerettete Kilos sichtbar machen', c: 1, min: 3, d: 'Wirkt nur, wenn eine Gruppe gestartet ist und dort über die Hälfte mitmacht. Sonst wirkt es wie Schönfärberei.', fx: (S, c) => { const ok = liveOps(S).some(id => pct(S, id) >= 0.5); if (ok) { adj(S, OPS, 'O', -8 * c.m); T(S, 5 * c.m); return 'Am schwarzen Brett hängt es: 340 kg weniger in der Tonne. Das spricht sich herum.'; } T(S, -6); return 'Es wurde ein Erfolg gefeiert, den niemand gesehen hat. Das kostet Vertrauen.'; } },
    ko_zettel: { r: 'KO', n: 'Zettel-Umfrage in allen Gruppen', c: 2, d: 'Anonym, auf Papier, in der Pause. Zeigt für jede Gruppe die größte Hürde.', fx: (S, c) => { OPS.forEach(id => insight(S, id, false)); T(S, 2); return 'Zettel-Umfrage ausgewertet. Für jede Gruppe liegt die größte Hürde vor.'; } },
    vo_warum: { r: 'VO', n: 'Das Warum persönlich erzählen (Mitgliederabend)', c: 1, d: 'Weniger Spenden, weniger Fahrer, mehr Kund:innen: Gerd erzählt, warum Korbi helfen soll. Senkt Nicht-Wissen überall, etwas Nicht-Wollen, stärkt Vertrauen.', fx: (S, c) => { adj(S, ALL, 'W', -14 * c.m); adj(S, OPS, 'O', -5 * c.m); T(S, 5 * c.m); return 'Der Vorsitzende erzählt am Mitgliederabend, warum Korbi kommt.'; } },
    vo_zusage: { r: 'VO', n: 'Zusage: Korbi entscheidet nie über Menschen', c: 0, once: 1, d: 'Öffentlich und verbindlich: Korbi plant Touren und Mengen. Wer was bekommt, entscheiden immer Menschen. Achtung: Späterer Druck wäre Wortbruch.', fx: (S, c) => { S.f.zusage = true; adj(S, ['AG'], 'O', -14); adj(S, ['FA'], 'O', -6); adj(S, OPS, 'O', -3); adj(S, OPS, 'D', -6); T(S, 5); return 'Zusage des Vorstands: Korbi entscheidet nie, wer was bekommt.'; } },
    vo_tandem: { r: 'VO', n: 'Fahrtkosten erstatten und Übungs-Tandems einplanen', c: 6, once: 1, d: 'Zeit und Geld für das Neue, offiziell. Senkt Nicht-Dürfen überall und Nicht-Können.', fx: (S, c) => { S.f.zeit = true; adj(S, OPS, 'D', -14); adj(S, OPS, 'K', -8); return 'Fahrtkosten werden erstattet, Übungs-Tandems stehen im Schichtplan.'; } },
    vo_vorbild: { r: 'VO', n: 'Vorleben: Gerd plant seine eigenen Touren mit Korbi', c: 1, min: 3, d: 'Der 72-jährige Vorsitzende nutzt Korbi sichtbar selbst, mit der Enkelin an seiner Seite.', fx: (S, c) => { adj(S, OPS, 'O', -8 * c.m); adj(S, ['FA'], 'K', -4 * c.m); T(S, 3 * c.m); return 'Gerd plant seine Dienstagstour mit Korbi. „Wenn ich das kann, könnt ihr das auch.“'; } },
    vo_druck: { r: 'VO', n: 'Ansage: Schichten gibt es nur noch über Korbi', c: 0, min: 3, d: 'Bringt sofort mehr Eintragungen, aber Ehrenamtliche verzeihen Druck selten. Nicht-Wollen steigt, Vertrauen sinkt.', fx: (S, c) => { S.f.druck = true; adj(S, OPS, 'O', 14); T(S, S.f.zusage ? -18 : -12); return S.f.zusage ? 'Druck-Ansage trotz früherer Zusage. Das wird als Wortbruch empfunden, zwei Fahrer kündigen ihr Ehrenamt.' : 'Druck-Ansage des Vorstands. Es wird eingetragen, aber gemurrt.'; } },
    vo_stiftung: { r: 'VO', n: 'Stiftungsgeld beantragen', c: 0, once: 1, d: '15 Punkte zusätzlich. Die Stiftung will einen Wirkungsbericht.', fx: (S, c) => { S.f.budgetPlus = true; S.budget += 15; return 'Eine Stiftung gibt 15 Punkte zusätzlich frei.'; } },
    vo_papier: { r: 'VO', n: 'Papier-Schichtplan abschaffen', c: 0, min: 4, once: 1, d: 'Solange Zettel parallel laufen, bleibt die Beteiligung gedeckelt. Zu früh abgeschafft, verlierst du Leute.', fx: (S, c) => { S.f.alt = true; const bad = OPS.filter(id => !S.d[id].live || S.d[id].b.K > 55); if (bad.length) { adj(S, bad, 'O', 10); T(S, -8); return 'Papier-Schichtplan abgeschafft. Für ' + bad.map(dn).join(', ') + ' kam das zu früh.'; } T(S, 2); return 'Papier-Schichtplan abgeschafft. Alle waren bereit, Korbi ist jetzt die eine Quelle.'; } },
    di_daten: { r: 'DI', n: 'Märkte, Touren und Mengen der letzten Jahre erfassen', c: 4, d: 'Korbi lernt aus echten Daten statt aus Vermutungen. Hebt die Verlässlichkeit deutlich.', fx: (S, c) => { S.f.migr = true; Qd(S, 15 * c.m); return 'Die Daten der letzten Jahre sind erfasst. Korbi rechnet jetzt mit echten Mengen.'; } },
    di_offline: { r: 'DI', n: 'Offline-Betrieb zeigen: Nichts verlässt das Haus', c: 2, once: 1, d: 'Korbi läuft auf eigenen Laptops, ohne Cloud. Senkt Nicht-Dürfen überall und nimmt der Beratung die Datensorge.', fx: (S, c) => { S.f.rechte = true; adj(S, OPS, 'D', -10); adj(S, ['KB'], 'D', -12); adj(S, ['AG', 'KB'], 'O', -6); return 'Alle haben gesehen: Korbi läuft offline. Keine Daten verlassen das Haus.'; } },
    di_handys: { r: 'DI', n: 'Gespendete Handys mit Großschrift für den Fahrdienst', c: 4, once: 1, d: 'Mit Datenvolumen und nur drei großen Knöpfen. Senkt im Fahrdienst Nicht-Dürfen und Nicht-Können.', fx: (S, c) => { adj(S, ['FA'], 'D', -24); adj(S, ['FA'], 'K', -10); adj(S, ['JU'], 'D', -6); return 'Der Fahrdienst hat gespendete Handys mit Großschrift und Datenvolumen.'; } },
    di_waage: { r: 'DI', n: 'Robustes Tablet an der Lagerwaage', c: 4, once: 1, d: 'Abwaschbar, außerhalb des Kühlraums, die Waage zählt mit. Senkt im Lager Nicht-Dürfen stark.', fx: (S, c) => { adj(S, ['SO'], 'D', -30); adj(S, ['SO'], 'K', -8); adj(S, ['SP'], 'O', -6); return 'Am Lagerausgang hängt ein abwaschbares Tablet. Die Waage trägt die Mengen selbst ein.'; } },
    di_sprech: { r: 'DI', n: 'Sprechstunde am Ausgabetag: Lea hilft vor Ort', c: 3, min: 3, d: 'Gilt für diese Runde. Fängt die Fragen frisch gestarteter Gruppen ab und senkt dort Nicht-Können.', fx: (S, c) => { S.f.hyper = true; adj(S, liveOps(S), 'K', -8); return 'Lea sitzt am Ausgabetag mit Kaffee und Laptop im Flur. Fragen werden sofort beantwortet.'; } },
    di_notfall: { r: 'DI', n: 'Papier-Notfallmappe vorbereiten', c: 2, once: 1, d: 'Wenn Korbi ausfällt oder sich irrt, gibt es einen geordneten Weg zurück. Halbiert den Vertrauensschaden einer Panne.', fx: (S, c) => { S.f.rollback = true; return 'Die Notfallmappe liegt im Büro. Im Zweifel geht es auf Papier weiter.'; } },
    di_ehrlich: { r: 'DI', n: 'Korbi ehrlich machen: zeigt den Grund, Mensch bestätigt jede Tour', c: 3, once: 1, d: 'Keine Tour und keine Menge ohne menschliche Bestätigung. Stärkt Vertrauen und fängt Fehler ab.', fx: (S, c) => { S.f.poki = true; if (!S.f.panne) S.f.kiBeforePanne = true; T(S, 6); adj(S, OPS, 'O', -6); Qd(S, 4); return 'Korbi zeigt jetzt, warum es eine Tour vorschlägt. Bestätigt wird sie von einem Menschen.'; } },
    di_einfach: { r: 'DI', n: 'Vereinfachen: Großschrift, Sprachbedienung, drei Knöpfe', c: 3, d: 'Senkt Nicht-Können überall.', fx: (S, c) => { adj(S, OPS, 'K', -12 * c.m); return 'Korbi ist einfacher geworden: große Schrift, Sprachbedienung, drei Knöpfe.'; } },
    di_strom: { r: 'DI', n: 'Den eigenen Fußabdruck offenlegen: Solarstrom vom Dach', c: 1, once: 1, d: 'Korbi braucht so viel Strom wie eine Leselampe und läuft tagsüber vom Vereinsdach. Ehrlichkeit über KI stärkt Vertrauen.', fx: (S, c) => { adj(S, OPS, 'O', -5); adj(S, ['JU', 'SP'], 'W', -6); T(S, 3); return 'Am Laptop klebt ein Zettel: „Läuft gerade mit Sonne vom Dach.“ Das überzeugt manche Skeptiker.'; } },
    di_demo: { r: 'DI', n: 'Vorführen an der echten Tour von morgen', c: 1, tg: 1, d: 'Zeigt den Nutzen an einem echten Fall. Senkt Nicht-Wissen und etwas Nicht-Können.', fx: (S, c) => { adj(S, [c.t], 'W', -16 * c.m); adj(S, [c.t], 'K', -5 * c.m); return 'Vorführung im Bereich ' + dn(c.t) + ' an der echten Tour von morgen.'; } },
    ek_tandem: { r: 'EK', n: 'Üben im Tandem: Jung zeigt Alt', c: 3, tg: 1, d: 'Wirkt stark auf Nicht-Können. Wer nicht will, kommt gar nicht erst.', fx: (S, c) => { const d = S.d[c.t]; if (d.b.O > 60) { adj(S, [c.t], 'K', -12 * c.m); adj(S, [c.t], 'O', 5); return 'Tandem-Training im Bereich ' + dn(c.t) + '. Die Hälfte ist nicht gekommen: Das Problem war nicht das Können.'; } adj(S, [c.t], 'K', -28 * c.m); return 'Tandem-Training im Bereich ' + dn(c.t) + '. Das Nicht-Können sinkt deutlich.'; } },
    ek_paten: { r: 'EK', n: 'Pat:in in der Gruppe benennen', c: 3, tg: 1, d: 'Eine Person aus der Gruppe hilft den anderen. Erhöht dauerhaft die Unterstützung. Wirkt doppelt, wenn sich dort jemand freiwillig gemeldet hat.', fx: (S, c) => { S.f.keyUsers++; const v = S.f.volunteer[c.t] ? 2 : 1; adj(S, [c.t], 'K', -10 * v * c.m); adj(S, [c.t], 'O', -6 * v * c.m); return 'Pat:in im Bereich ' + dn(c.t) + ' benannt' + (v > 1 ? ' (eine Freiwillige oder ein Freiwilliger: wirkt doppelt).' : '.'); } },
    ek_karten: { r: 'EK', n: 'Kärtchen in Großschrift und Sprachnachrichten', c: 1, d: 'Senkt Nicht-Können ein wenig, überall.', fx: (S, c) => { adj(S, OPS, 'K', -7 * c.m); return 'Kärtchen in Großschrift und kurze Sprachnachrichten sind verteilt.'; } },
    ek_ehrlich: { r: 'EK', n: 'Offenes Gespräch: Braucht ihr uns dann noch?', c: 2, d: 'Ehrlich darüber reden, was Korbi übernimmt und was nie. Senkt Nicht-Wollen, besonders im Fahrdienst.', fx: (S, c) => { adj(S, ['FA'], 'O', -20 * c.m); adj(S, OPS, 'O', -6 * c.m); T(S, 3); return 'Offenes Gespräch: Korbi plant, aber die Beziehung zum Markt bleibt bei den Fahrern. Im Fahrdienst fällt eine Last ab.'; } },
    ek_dank: { r: 'EK', n: 'Anerkennung: Danke-Abend und Ehrenamtskarte', c: 3, once: 1, d: 'Wer Neues lernt, wird gesehen. Senkt Nicht-Wollen im Fahrdienst und bei den Jungen.', fx: (S, c) => { adj(S, ['FA'], 'O', -14); adj(S, ['JU', 'AG'], 'O', -8); T(S, 2); return 'Danke-Abend mit Suppe und Ehrenamtskarten. Wer Korbi gelernt hat, bekommt einen Extra-Applaus.'; } },
    ds_check: { r: 'DS', n: 'Datenschutz-Check für Kund:innendaten', c: 2, once: 1, d: 'Was über Kund:innen gespeichert wird und was nie. Senkt Nicht-Dürfen und schützt vor bösem Erwachen.', fx: (S, c) => { S.f.dsfa = true; if (!live(S).length) S.f.dsfaBeforeLive = true; adj(S, OPS, 'D', -10); T(S, 3); return 'Der Datenschutz-Check liegt vor: Kund:innendaten kommen gar nicht erst in Korbi.'; } },
    ds_richt: { r: 'DS', n: 'KI-Richtlinie auf einer Seite (geschrieben von Gerd und Lea)', c: 2, once: 1, d: 'Was darf in Korbi, was nicht, wer bestätigt? Von einem 72-Jährigen und seiner Enkelin geschrieben, verständlich für alle. Senkt Nicht-Dürfen überall.', fx: (S, c) => { S.f.regeln = true; adj(S, OPS, 'D', -16); adj(S, OPS, 'W', -4); return 'Die KI-Richtlinie passt auf eine Seite und hängt neben der Kaffeemaschine.'; } },
    ds_kurz: { r: 'DS', n: 'Kurz-Unterweisung für eine Gruppe', c: 1, tg: 1, d: '20 Minuten: Was darf in Korbi? Senkt dort Nicht-Dürfen.', fx: (S, c) => { adj(S, [c.t], 'D', -15 * c.m); adj(S, [c.t], 'K', -4 * c.m); return 'Kurz-Unterweisung im Bereich ' + dn(c.t) + '.'; } },
    mv_beschluss: { r: 'MV', n: 'KI-Richtlinie zur Abstimmung bringen', c: 0, once: 1, d: 'Die Mitgliederversammlung beschließt. Hebt das formale Nicht-Dürfen auf. Nur mit echten Sicherungen.', fx: (S, c) => beschluss(S, false) },
    mv_stopp: { r: 'MV', n: 'Einspruch: Start in dieser Runde aussetzen', c: 0, min: 3, d: 'Dein schärfstes Mittel. In dieser Runde startet keine Gruppe.', fx: (S, c) => { T(S, -2); return 'Der Sprecher der Ehrenamtlichen legt Einspruch ein. In dieser Runde startet keine Gruppe.'; } },
    mv_kasten: { r: 'MV', n: 'Kummerkasten auswerten und weitergeben', c: 0, d: 'Zeigt der Projektgruppe die größte Hürde der zwei kritischsten Gruppen. Senkt etwas Nicht-Wollen.', fx: (S, c) => { adj(S, OPS, 'O', -4 * c.m); OPS.slice().sort((a, b) => maxB(S.d[b]) - maxB(S.d[a])).slice(0, 2).forEach(id => insight(S, id, false)); return 'Der Kummerkasten ist ausgewertet. Zwei Erkenntnisse gehen an die Projektgruppe.'; } },
    mv_empf: { r: 'MV', n: 'Empfehlung an alle: „Wir Ehrenamtlichen stehen dahinter“', c: 0, d: 'Wirkt nur mit beschlossener Richtlinie. Senkt Nicht-Wollen überall.', fx: (S, c) => { if (!S.f.bv) return 'Der Sprecher kann noch nichts empfehlen: Es gibt keine beschlossene Richtlinie.'; adj(S, OPS, 'O', -10 * c.m); T(S, 4 * c.m); return 'Der Sprecher der Ehrenamtlichen empfiehlt allen, Korbi auszuprobieren.'; } },
    d_test: { r: 'DEPT', n: 'Korbi ernsthaft ausprobieren', c: 0, d: 'Du arbeitest wirklich mit Korbi. Zählt als Beteiligung und macht es anderen leichter.', fx: (S, c) => { const d = S.d[c.d]; if (!d.live) { adj(S, [c.d], 'W', -3 * c.s); return null; } d.mod += 1; adj(S, [c.d], 'K', -4 * c.s); return null; } },
    d_melden: { r: 'DEPT', n: 'Anliegen offen ansprechen', c: 0, d: 'Du sagst der Projektgruppe offen, was eure größte Hürde ist. Sie bekommt eine Erkenntnis.', fx: (S, c) => { insight(S, c.d, true); adj(S, [c.d], 'O', -4 * c.s); return 'Aus dem Bereich ' + dn(c.d) + ' kommt eine offene Rückmeldung an die Projektgruppe.'; } },
    d_flur_neg: { r: 'DEPT', n: 'Flurfunk: Bedenken weitertragen', c: 0, tg: 1, d: 'Du erzählst in einer anderen Gruppe, was bei euch schlecht läuft. Dort steigt das Nicht-Wollen.', fx: (S, c) => { adj(S, [c.t], 'O', 7 * c.s); T(S, -1 * c.s); return 'Flurfunk: Im Bereich ' + dn(c.t) + ' machen Bedenken die Runde.'; } },
    d_flur_pos: { r: 'DEPT', n: 'Flurfunk: Gutes weitererzählen', c: 0, tg: 1, d: 'Du erzählst in einer anderen Gruppe, was gut läuft. Wirkt nur halb, wenn es bei euch selbst noch hakt.', fx: (S, c) => { const h = maxB(S.d[c.d]) > 60 ? 0.5 : 1; adj(S, [c.t], 'O', -6 * c.s * h); adj(S, [c.t], 'W', -4 * c.s * h); return 'Flurfunk: Im Bereich ' + dn(c.t) + ' hört man Gutes über Korbi.'; } },
    d_zettel: { r: 'DEPT', n: 'Eigene Zettel und Chatgruppe weiterführen', c: 0, min: 3, d: 'Du planst weiter auf deine Art und trägst in Korbi nur das Nötigste ein. Spart dir Zeit, kostet Beteiligung.', fx: (S, c) => { S.d[c.d].mod -= 1; return null; } },
    d_pate: { r: 'DEPT', n: 'Als Pat:in melden', c: 0, d: 'Du bietest an, anderen zu helfen. Wirkt richtig, wenn die Ehrenamtskoordination dich benennt.', fx: (S, c) => { S.f.volunteer[c.d] = true; adj(S, [c.d], 'K', -4 * c.s); return 'Im Bereich ' + dn(c.d) + ' meldet sich jemand freiwillig als Pat:in.'; } },
    d_helfen: { r: 'DEPT', n: 'Anderen helfen', c: 0, min: 3, d: 'Du zeigst anderen, wie es geht. Senkt Nicht-Können in deiner Gruppe.', fx: (S, c) => { adj(S, [c.d], 'K', -7 * c.s); return null; } },
    l_vor: { r: 'LEAD', n: 'Ansage an die Gruppe: „Ich probiere es als Erste:r“', c: 0, d: 'Du stellst dich sichtbar hinter Korbi. Senkt Nicht-Wollen und Nicht-Dürfen in deiner Gruppe.', fx: (S, c) => { adj(S, [c.d], 'O', -10); adj(S, [c.d], 'D', -10); return 'Die Leitung im Bereich ' + dn(c.d) + ' probiert Korbi sichtbar als Erste aus.'; } },
    l_schutz: { r: 'LEAD', n: 'Gruppe schützen: „Erst die Ausgabe, Technik später“', c: 0, d: 'Du hältst der Gruppe den Rücken frei. Dort steigt das Nicht-Dürfen.', fx: (S, c) => { adj(S, [c.d], 'D', 12); adj(S, [c.d], 'O', 4); return 'Die Leitung im Bereich ' + dn(c.d) + ' sagt: erst die Ausgabe, Technik später.'; } }
  };

  function beschluss(S, auto) {
    S.f.bv = true; S.f.bvSafe = !!(S.f.rechte || S.f.regeln || S.f.zusage);
    adj(S, OPS, 'D', -18); T(S, S.f.bvSafe ? 8 : -4);
    if (auto) return 'Die Mitgliederversammlung beschließt die KI-Richtlinie, nachdem Sicherungen vorliegen.';
    return S.f.bvSafe ? 'Die Mitgliederversammlung beschließt die KI-Richtlinie, mit echten Sicherungen.' : 'Die Richtlinie ist beschlossen, aber ohne Sicherungen. In der Teeküche wird gemurrt.';
  }

  /* -------------------------------------------------------------- Ereignisse */
  const RN = [null,
    { w: 'Woche 1–2', ph: 'Auftauen', t: 'Zuhören' },
    { w: 'Woche 3', ph: 'Auftauen', t: 'Regeln und Vertrauen' },
    { w: 'Woche 4–5', ph: 'Verändern', t: 'Wer startet zuerst?' },
    { w: 'Woche 6–7', ph: 'Verändern', t: 'Die erste Panne' },
    { w: 'Woche 8–9', ph: 'Verändern', t: 'Ansturm vor Weihnachten' },
    { w: 'Woche 10–12', ph: 'Einfrieren', t: 'Verankern' }];

  const EV = [null,
    S => ({ titel: 'Dienstag, 21:14 Uhr: eine Nachricht im Vereinschat', text: '„Liebe alle, ab November plant Korbi, unser neuer KI-Helfer, die Abholtouren und Mengen. Bis Weihnachten sollen möglichst alle damit arbeiten. Gerd“. Darunter: 14 Daumen, 6 Fragezeichen und eine Fahrerin, die schreibt: „Was ist ein Korbi?“', folge: 'Korbi ist erst ab Woche 4 bereit. Jetzt geht es darum, herauszufinden, was die Gruppen wirklich bewegt.' }),
    S => { if (S.f.zusage || S.f.rechte) return { titel: 'Ein Gerücht verpufft', text: 'In der Ausgabe heißt es, Korbi melde Kund:innen an das Jobcenter. Es hält sich nicht: Alle wissen inzwischen, dass Korbi offline läuft und nie über Menschen entscheidet.', folge: 'Keine Auswirkung. Frühe Klarheit zahlt sich aus.' }; adj(S, ['AG'], 'O', 8); adj(S, ['KB'], 'D', 6); adj(S, OPS, 'D', 4); return { titel: 'Gerücht: „Korbi führt Listen über Bedürftige“', text: 'In der Ausgabe heißt es, Korbi speichere, wer wie oft kommt, und gebe das ans Jobcenter weiter. Am Donnerstag fragen die ersten Kund:innen, ob sie noch kommen dürfen.', folge: 'Nicht-Wollen in der Ausgabe steigt, überall wächst die Unsicherheit, was erlaubt ist.' }; },
    S => { if (S.f.zeit) return { titel: 'Korbi ist bereit, die Erntedank-Spenden auch', text: 'Korbi ist einsatzbereit. Gleichzeitig kommen die Erntedank-Spenden, Kisten stapeln sich bis zur Decke. Weil Tandems im Plan stehen, bleibt trotzdem Luft.', folge: 'Ab jetzt kann die Koordinatorin Gruppen starten lassen. Wer zu viele auf einmal startet, überlastet die Unterstützung.' }; adj(S, ['FA', 'SO'], 'D', 10); return { titel: 'Korbi ist bereit, die Erntedank-Spenden auch', text: 'Korbi ist einsatzbereit. Gleichzeitig kommen die Erntedank-Spenden, Kisten stapeln sich bis zur Decke. „Dafür habe ich jetzt wirklich keine Zeit“ ist der Satz der Woche.', folge: 'Nicht-Dürfen steigt in Fahrdienst und Lager (keine Zeit). Ab jetzt können Gruppen starten.' }; },
    S => { S.f.panne = true; const l = liveOps(S); const wo = l.length ? 'im Bereich ' + dn(l[0]) : 'im Probelauf'; if (S.f.poki) { T(S, -2); return { titel: 'Panne abgefangen', text: 'Korbi plant ' + wo + ' eine Tour zu einem Markt, der seit Montag geschlossen ist. Beim Bestätigen fällt es dem Fahrer auf, er streicht den Stopp.', folge: 'Kaum Schaden. Die menschliche Bestätigung hat gewirkt.' }; } const loss = S.f.rollback ? -6 : -12; T(S, loss); adj(S, l.length ? l : OPS, 'O', 8); return { titel: 'Panne: 200 Kilo Joghurt verdorben', text: 'Korbi schätzt ' + wo + ' die Menge einer Großspende viel zu niedrig. Es fährt nur ein kleiner Wagen, der Rest bleibt in der Sonne stehen. 200 Kilo Joghurt landen in der Tonne, und die Lokalzeitung fragt nach.', folge: 'Das Vertrauen sinkt' + (S.f.rollback ? ' (dank Notfallmappe nur halb so stark)' : '') + ', das Nicht-Wollen steigt.' }; },
    S => { const tx = [], fo = []; if (!S.f.migr) { Qd(S, -12); T(S, -6); tx.push('Vor Weihnachten kommen neue Märkte dazu. Korbi kennt weder sie noch ihre Mengen und plant ins Blaue. „Dem Ding kann man nicht trauen.“'); fo.push('Verlässlichkeit und Vertrauen sinken (die Daten wurden nie erfasst)'); } if (S.f.keyUsers < 2) { S.f.capMinus = 8; tx.push('Lea hat Prüfungsphase, und sonst kann niemand helfen. Fragen bleiben tagelang liegen.'); fo.push('die Unterstützung sinkt in dieser Runde (zu wenige Pat:innen)'); } if (!tx.length) return { titel: 'Ansturm vor Weihnachten, und es läuft', text: '30 Prozent mehr Kund:innen. Die Daten sind gepflegt, in jeder Gruppe gibt es Pat:innen. Fragen werden am selben Tag beantwortet.', folge: 'Keine Störung. Gute Vorbereitung ist unsichtbar, wenn sie wirkt.' }; return { titel: 'Ansturm vor Weihnachten: Es knirscht', text: tx.join(' '), folge: fo.join('; ') + '.' }; },
    S => { if (S.T >= 55) return { titel: 'Nach den Feiertagen', text: 'Der Trubel ist vorbei, der Alltag kommt zurück. Weil das Vertrauen im Verein stabil ist, bleiben die meisten bei Korbi.', folge: 'Letzte Runde. Was jetzt nicht verankert wird, rutscht zurück: Papierpläne, Dank, sichtbare Erfolge.' }; adj(S, liveOps(S), 'O', 7); return { titel: 'Nach den Feiertagen', text: 'Der Trubel ist vorbei. In den Gruppen tauchen die alten Zettel und Chatgruppen wieder auf.', folge: 'Bei niedrigem Vertrauen rutschen Gruppen zurück: Das Nicht-Wollen steigt. Letzte Runde zum Verankern.' }; }
  ];

  const MOD = [null,
    { lage: 'Lest die Chatnachricht vor. Frage in die Runde: „Wie hast du in deiner Rolle davon erfahren, und was war dein erster Gedanke?“ Die Gruppenrollen antworten in ihrer Rolle, ohne ihr eigentliches Problem zu nennen.', aktion: 'Die Projektgruppe sollte jetzt zuhören statt handeln. Wer sofort trainiert, trainiert am Problem vorbei.', ergebnis: 'Frage an die Projektgruppe: „Was wisst ihr jetzt, was vermutet ihr nur?“' },
    { lage: 'Mitgliederabend: Die Projektgruppe stellt sich drei Minuten den Fragen der Ehrenamtlichen. Wer weicht aus?', aktion: 'Hinweis: Regeln und Zusagen vor dem Start sind günstig. Nachher sind sie teuer.', ergebnis: 'Wurde das Warum erzählt? Gibt es eine Richtlinie? Weiß jede Gruppe, dass Korbi offline läuft?' },
    { lage: 'Die Schlüsselfrage: Welche Gruppe startet zuerst und warum? Die Gruppen dürfen widersprechen.', aktion: 'Die Koordinatorin startet Gruppen. Der Sprecher der Ehrenamtlichen kann aussetzen.', ergebnis: 'Frage: „Warum diese Gruppe zuerst?“ Eine Gruppe mit hoher Hürde zu starten, heißt sie zu überrollen.' },
    { lage: 'Krisengespräch zur Panne: Was sagt der Verein der Lokalzeitung, was den Ehrenamtlichen? Lass den Vorsitzenden eine Botschaft formulieren.', aktion: 'Weitermachen oder anhalten? Druck ist jetzt verlockend.', ergebnis: 'Frage: „Woran habt ihr festgemacht, ob es weitergeht?“' },
    { lage: 'Frage an die Gruppen: „Was hat sich für dich seit Woche 1 verändert?“ Achte auf die Veränderungskurve.', aktion: 'Letzte Chance für späte Starts. Wer erst jetzt startet, schafft die Zahl kaum noch.', ergebnis: 'Vergleich: Wo wird Korbi wirklich genutzt, wo nur pro forma?' },
    { lage: 'Verankern: „Woran merkt man im nächsten Herbst, dass Korbi geblieben ist?“ Sammelt drei Verankerungen.', aktion: 'Den Papier-Schichtplan abschaffen ist jetzt die große Entscheidung des Vorstands.', ergebnis: 'Danach folgt die Auflösung mit allen verdeckten Hürden.' }
  ];

  const HINTS = [null,
    'Hör zu, bevor du handelst. Arbeite mit, frag nach. Niemand sagt dir die Ursache direkt.',
    'Jetzt ist die Zeit für das Warum, für Regeln und Zusagen. Stimmt euch in der Projektgruppe ab. Das Budget ist knapp.',
    'Korbi ist bereit. Entscheidet gemeinsam: Wer startet zuerst? Eine Gruppe mit hoher Hürde zu starten, heißt sie zu überrollen.',
    'Nach der Panne schauen alle auf euch. Passt jede Maßnahme zur Ursache?',
    'Gruppen, die jetzt nicht starten, schaffen bis Woche 12 kaum noch die Beteiligung. Reicht die Unterstützung?',
    'Verankern: Papierplan, Dank, sichtbare Erfolge. Was jetzt nicht gesichert ist, rutscht zurück.'];

  return {
    id: 'tafel', titel: 'Korbi kommt', icon: '🧺', feld: 'NGO-Praxis · Ehrenamt · Green AI',
    teaser: 'Ein Tafel-Verein, 64 Ehrenamtliche, ein KI-Helfer auf alten Laptops. Zwölf Wochen bis Weihnachten.',
    GOAL, EFF: 0.86, START_BUDGET: 38, POT: 1.27, WMAX: 0.65, T0: 50, Q0: 55,
    DEPTS, STAB: 'VS', QUOTES, ROLES, ROLE_ORDER, MERGE, EXTRA_NAMES, EXTRA_DEPTS, NEUTRAL: ['MV'],
    EXTRA: { titel: 'Ehrenamtliche:r', wer: 'Du hilfst seit einigen Jahren im Bereich {name}. Von Korbi hast du im Vereinschat gelesen.', bord: 'Du gehst an Bord, wenn diese Hürde in deiner Gruppe spürbar kleiner geworden ist.' },
    A, RN, EV, MOD, HINTS,
    PRIO: { MV: 0, VO: 1, DS: 2, DI: 3, EK: 5, KO: 6, CT: 7, LEAD: 8, DEPT: 9 },
    GRP: { KO: 'Koordination', VO: 'Vorstand', DI: 'Digital-Ehrenamt', EK: 'Ehrenamtskoordination', DS: 'Datenschutz', MV: 'Sprecher der Ehrenamtlichen', CT: 'Für alle in der Projektgruppe', LEAD: 'Als Leitung deiner Gruppe', DEPT: 'Dein Verhalten in dieser Runde' },
    LIVE_ROLE: 'KO', LIVE_FROM: 3, STOP_ACTION: 'mv_stopp', OVERRUN: 70,
    QUIET: { d_test: 'Ehrenamtliche probieren Korbi ernsthaft aus.', d_zettel: 'Ehrenamtliche führen ihre Zettel weiter.', d_helfen: 'Ehrenamtliche helfen anderen.' },
    flags: () => ({ zusage: false, rechte: false, regeln: false, dsfa: false, bv: false, bvSafe: false, rollback: false, poki: false, migr: false, zeit: false, alt: false, keyUsers: 0, hyper: false, druck: false, capMinus: 0, budgetPlus: false, volunteer: {}, overrun: {}, panne: false }),
    hooks: {
      onRoundStart(S) { S.f.hyper = false; S.f.druck = false; S.f.capMinus = 0; },
      afterActions(S, say) {
        const hasMV = S.order.some(pid => S.players[pid].role === 'MV');
        if (!S.f.bv && !hasMV && (S.f.rechte || S.f.regeln || S.f.zusage)) say(beschluss(S, true), 'act');
        if (!S.f.bv) OPS.forEach(id => { S.d[id].b.D = Math.max(S.d[id].b.D, 35); });
      },
      beforeFirstLive(S) { S.f.dsfaBeforeLive = !!S.f.dsfa; },
      cap: S => 12 + 8 * S.f.keyUsers + (S.f.hyper ? 20 : 0) - S.f.capMinus,
      capBase: S => 12 + 8 * S.f.keyUsers,
      targetMod(S, id, t, n) { t *= (S.f.alt ? 1 : 0.84); if (S.f.druck) t += 0.12 * n; return t; },
      afterUsage(S, say) { if (S.f.druck) say('Nach der Druck-Ansage tragen sich mehr Leute ein. Wie viel davon echte Beteiligung ist, zeigt die nächste Runde.', 'bad'); }
    },
    outcome(S) {
      const u = total(S);
      if (u >= GOAL && S.T >= 50) return { k: 'win', titel: 'Der Korb ist voll', text: u + ' von 64 Ehrenamtlichen arbeiten mit Korbi, und der Verein zieht an einem Strang. Weniger landet in der Tonne, mehr bei den Menschen.' };
      if (u >= GOAL) return { k: 'mid', titel: 'Ziel erreicht, aber mit Rissen', text: u + ' von 64 arbeiten mit Korbi. Das Vertrauen liegt aber nur bei ' + S.T + '. Wer sich gedrängt fühlt, bleibt im Ehrenamt irgendwann weg.' };
      if (u >= 42) return { k: 'mid', titel: 'Knapp daneben', text: u + ' von 64 arbeiten mit Korbi. Es fehlten ' + (GOAL - u) + ' Menschen. In der Auflösung seht ihr, welche Hürde stehen geblieben ist.' };
      return { k: 'lose', titel: 'Korbi steht in der Ecke', text: 'Nur ' + u + ' von 64 arbeiten mit Korbi. Die Technik lief, aber die Menschen wurden nicht mitgenommen.' };
    },
    TXT: {
      produkt: 'Korbi', org: 'Tafel Rheinwiesen e.V.', einheit: 'Gruppe', einheiten: 'Gruppen',
      menschen: 'Ehrenamtliche', team: 'Projektgruppe', zeitraum: 'zwölf Wochen',
      users: 'Ehrenamtliche mit Korbi', usersShort: 'arbeiten mit Korbi', T: 'Vertrauen im Verein', Q: 'Verlässlichkeit von Korbi',
      live: 'gestartet', notLive: 'noch nicht gestartet', liveVerb: 'Gestartet', overrunVerb: 'ist gestartet', stopNoun: 'r Start',
      liveGroup: 'Start in Gruppen (deine Entscheidung als Koordinatorin)', liveHelp: 'Welche Gruppen starten in dieser Runde mit Korbi?',
      support: 'Support vor Ort', qLow: 'Korbi verplant sich immer wieder. In den gestarteten Gruppen wachsen Frust und Unsicherheit.',
      haltungFrage: 'Deine Haltung zu Korbi in dieser Runde', testAct: 'd_test'
    },
    FLAGS: [['bv', 'KI-Richtlinie beschlossen'], ['zusage', 'Zusage: Korbi entscheidet nie über Menschen'], ['rechte', 'Offline-Betrieb gezeigt'], ['regeln', 'Richtlinie auf einer Seite'], ['dsfa', 'Datenschutz-Check'], ['poki', 'Mensch bestätigt jede Tour'], ['migr', 'Daten erfasst'], ['rollback', 'Notfallmappe'], ['zeit', 'Fahrtkosten & Tandems'], ['keyUsers', 'Pat:innen'], ['alt', 'Papierplan abgeschafft']],
    INTRO: [
      'Die <b>Tafel Rheinwiesen e.V.</b> rettet Lebensmittel aus 23 Märkten und gibt sie an rund 900 Haushalte weiter. 64 Ehrenamtliche und zwei Hauptamtliche halten das am Laufen. Die Touren stehen auf Zetteln, die Mengen im Kopf von Klaus, und vieles verdirbt, weil der Wagen zu klein oder zu spät ist.',
      'Lea, Informatikstudentin und Enkelin des Vorsitzenden, hat <b>„Korbi“</b> aufgesetzt: ein kleines KI-Modell, das <b>offline auf drei gespendeten Laptops</b> läuft, Touren und Mengen vorschlägt und Infos in andere Sprachen übersetzt. Der Vorstand will: <b>Bis Weihnachten sollen mindestens 80 % der Ehrenamtlichen (51 von 64) mit Korbi arbeiten.</b>'
    ],
    STORY: {
      mensch: 'Aylin, Koordinatorin ohne Weisungsrecht, Gerd (72) und Lea (19), und 64 Ehrenamtliche, die jederzeit gehen können.',
      nebel: 'Zettelwirtschaft, Mengen im Kopf, Gerüchte über Listen und die Frage: Braucht man uns dann noch?',
      ki: 'Korbi schätzt Mengen, plant Touren, übersetzt Infos. Offline, ohne Cloud, mit Solarstrom vom Dach.',
      entscheidet: 'Menschen bestätigen jede Tour, pflegen die Beziehung zu den Märkten und entscheiden, wer was bekommt.',
      wirkung: 'Weniger in der Tonne, weniger Leerfahrten, mehr Zeit für die Menschen in der Schlange.',
      werkzeug: 'Eine KI-Richtlinie auf einer Seite, die jeder Verein in einem Abend schreiben kann, und die vier Fragen: Wissen, Können, Wollen, Dürfen.'
    },
    RETRO: [
      'An welcher Stelle hat eine Maßnahme <b>nicht zur Ursache gepasst</b>? Woran hättet ihr es merken können?',
      'Ehrenamtliche: Wann habt ihr euch <b>gesehen gefühlt</b>, wann übergangen?',
      'Was ist im Ehrenamt <b>anders als im Unternehmen</b>? Wo hätte Druck in einer Firma funktioniert und hier nicht?',
      'Was hat die <b>Ehrlichkeit über Korbi</b> (offline, Strom, Fehler) bewirkt?',
      'Welche <b>eine Regel</b> würdet ihr in die KI-Richtlinie eures eigenen Vereins schreiben?'
    ],
    WORLD: {
      // Vereinsgelände der Tafel in einem Gewerbehof
      umgebung: 'stadt', palette: { sky: '#bcd6ea', land: '#93ad6e', boden: '#9a968c', pflaster: '#cbc5b8', accent: '#e8833a' },
      mitte: { name: 'Vereinsbüro · Korbi', kleid: '#3a5b8c', wand: '#efe6d4' },
      orte: {
        FA: { typ: 'halle', breite: 9, wand: '#d9d4c8', kleid: '#3d6fa8', props: ['vans'] },
        SO: { typ: 'halle', wand: '#cfd3d6', kleid: '#3f8a4b', props: ['paletten'], ware: ['#7fae4a', '#e0862e', '#c9a06a', '#d94f3a'] },
        AG: { typ: 'pavillon', wand: '#c9503f', kleid: '#a8423a', props: ['tische'], ware: ['#7fae4a', '#e0862e', '#d94f3a'] },
        KB: { typ: 'buero', etagen: 1, breite: 7, wand: '#e6e2da', kleid: '#7a5aa6', props: ['schreibtische'] },
        SP: { typ: 'buero', etagen: 2, breite: 7, wand: '#e9e4d8', kleid: '#b5548a' },
        JU: { typ: 'pavillon', breite: 7, wand: '#4f9bd8', kleid: '#35a3c4', props: ['tische'] }
      }
    }
  };
});
