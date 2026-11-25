/* Operation Kurswechsel LIVE – Spielmechanik (läuft im Browser und in Node für Tests) */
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
  const GOAL = 56, TOTAL = 70, ROUNDS = 6;
  const EFF = 0.86, START_BUDGET = 38, POT = 1.27, WMAX = 0.65;

  const DEPTS = {
    AD: { name: 'Vertrieb Außendienst', kurz: 'Außendienst', icon: '🚗', n: 14, b: [55, 40, 75, 45] },
    ID: { name: 'Vertrieb Innendienst', kurz: 'Innendienst', icon: '🖥️', n: 10, b: [50, 75, 40, 30] },
    KS: { name: 'Kundenservice', kurz: 'Service', icon: '🎧', n: 12, b: [75, 45, 55, 30] },
    MK: { name: 'Marketing', kurz: 'Marketing', icon: '📣', n: 5, b: [30, 35, 15, 20] },
    PT: { name: 'Projektabwicklung & Technik', kurz: 'Technik', icon: '🛠️', n: 14, b: [50, 50, 35, 75] },
    BV: { name: 'Buchhaltung & Verwaltung', kurz: 'Verwaltung', icon: '📒', n: 8, b: [55, 40, 35, 75] },
    ST: { name: 'Geschäftsführung, IT & Personal', kurz: 'Stab', icon: '🧭', n: 7, b: [15, 20, 10, 15] }
  };
  const ALL = Object.keys(DEPTS);
  const OPS = ALL.filter(x => x !== 'ST');

  // Was Menschen in der Abteilung im Interview sagen (je Hürde)
  const QUOTES = {
    AD: { W: '„Wofür genau? Ich kenne meine Kunden seit 15 Jahren.“', K: '„Im Auto tippe ich keine Romane ins Handy.“', O: '„Meine Kontakte sind mein Kapital. Und wer liest eigentlich meine Besuchsberichte?“', D: '„Auf dem Diensthandy läuft das Ding nicht mal.“' },
    ID: { W: '„Was passiert mit unseren Angebotslisten?“', K: '„In Excel bin ich in zwei Minuten fertig. Im neuen System suche ich zwanzig.“', O: '„Wieder ein Tool, das in einem Jahr keiner mehr nutzt.“', D: '„Darf ich Angebote überhaupt aus dem CRM verschicken?“' },
    KS: { W: '„Uns hat niemand gesagt, was sich für uns ändert. Übernimmt die KI die Kundenmails?“', K: '„Zwischen zwei Anrufen ist keine Zeit zum Ausprobieren.“', O: '„Wenn die KI antwortet, wofür braucht man uns dann noch?“', D: '„Dürfen wir der KI Kundendaten geben?“' },
    MK: { W: '„Wir würden gern früher eingebunden.“', K: '„Die Segmentierung müssten wir einmal gezeigt bekommen.“', O: '„Wir wollen das. Endlich saubere Daten.“', D: '„Für Kampagnen brauchen wir Exportrechte.“' },
    PT: { W: '„Was hat ein Monteur mit einem Vertriebstool zu tun?“', K: '„Auf der Baustelle mit Handschuhen? Viel Spaß.“', O: '„Noch mehr Doku für die da oben.“', D: '„Wir haben weder Tablets noch Zugänge. Und Zeit fürs Eintragen steht in keinem Einsatzplan.“' },
    BV: { W: '„Was heißt KI-unterstützt für unsere Rechnungen?“', K: '„Zwei Systeme pflegen kann hier niemand.“', O: '„Bisher stimmt jede Zahl. Warum ändern?“', D: '„Ohne Schnittstelle zur Buchhaltung und ohne klare Datenschutzregeln fasse ich das nicht an.“' },
    ST: { W: '„Wir kennen den Plan.“', K: '„Wir üben noch.“', O: '„Wir stehen dahinter.“', D: '„Keine Hürden.“' }
  };

  /* ------------------------------------------------------------------ Rollen */
  const pct = (S, id) => S.d[id].users / S.d[id].n;
  const maxB = d => Math.max(d.b.W, d.b.K, d.b.O, d.b.D);
  const avgB = d => (d.b.W + d.b.K + d.b.O + d.b.D) / 4;
  const avgOps = (S, k) => OPS.reduce((s, id) => s + S.d[id].b[k], 0) / OPS.length;

  const zielAnliegen = (dept, k) => ({ t: 'Dein Anliegen wurde gelöst: ' + BN[k] + ' in deiner Abteilung liegt am Ende unter 35.', f: S => S.d[dept].b[k] < 35 });
  const zielNichtUeberrollt = dept => ({ t: 'Deine Abteilung wurde nicht überrollt (keine Live-Schaltung, solange eine Hürde über 70 lag).', f: S => !S.f.overrun[dept] });

  const ROLES = {
    CL: { team: 'change', dept: 'ST', titel: 'Change-Lead (Projektleitung)', person: 'Miriam Keller', icon: '🧭',
      wer: 'Du leitest die Einführung von „Lotse“. Du hast keine Weisungsbefugnis über die Abteilungen, aber du steuerst den Fahrplan.',
      auftrag: 'Finde heraus, was die Abteilungen wirklich bremst, und sorge dafür, dass jede Maßnahme zur Ursache passt. Du entscheidest ab Woche 4, welche Abteilungen live gehen.',
      tipp: 'Frag im Gespräch nach. Niemand sagt dir die Ursache direkt. Eine Schulung hilft nur bei Nicht-Können.',
      ziele: [{ t: 'Mindestens 56 von 70 Mitarbeitenden nutzen Lotse.', f: S => total(S) >= GOAL }, { t: 'Das Vertrauen im Haus liegt am Ende bei mindestens 55.', f: S => S.T >= 55 }] },
    GF: { team: 'change', dept: 'ST', titel: 'Geschäftsführerin (Sponsorin)', person: 'Dr. Helena Brandt', icon: '👩‍💼',
      wer: 'Du hast „Lotse“ beschlossen und die Rundmail geschrieben. Dir sitzt die Bank im Nacken: Der Vertrieb muss planbarer werden.',
      auftrag: 'Du gibst Budget, Zeit und Zusagen. Dein Wort wiegt am schwersten, im Guten wie im Schlechten. Druck wirkt schnell, kostet aber Vertrauen.',
      tipp: 'Sichtbare Unterstützung der Chefin ist der stärkste Hebel im Change. Wortbruch der teuerste Fehler.',
      ziele: [{ t: 'Mindestens 56 von 70 nutzen Lotse.', f: S => total(S) >= GOAL }, { t: 'Du bist ohne Zusatzbudget ausgekommen.', f: S => !S.f.budgetPlus }] },
    IT: { team: 'change', dept: 'ST', titel: 'IT-Leitung', person: 'Jonas Demir', icon: '💻',
      wer: 'Du betreibst die Systeme mit einem Dreierteam. Der MVP ist noch wacklig, die Altdaten liegen in zwölf Excel-Listen.',
      auftrag: 'Sorge für Datenqualität, Zugänge, Schnittstellen und einen Weg zurück. Ein instabiles System zerstört jede Akzeptanz.',
      tipp: 'Viele „Die wollen nicht“ sind in Wahrheit „Die kommen gar nicht rein“.',
      ziele: [{ t: 'Die Systemqualität liegt am Ende bei mindestens 75.', f: S => S.Q >= 75 }, { t: 'Ein Rollback-Plan lag vor der ersten Live-Schaltung vor.', f: S => S.f.rbBeforeLive === true }] },
    PO: { team: 'change', dept: 'ST', titel: 'Product Owner des MVP', person: 'Lea Winkler', icon: '🧪',
      wer: 'Du hast den MVP gebaut. Er kann Kontakte, Angebote und einen KI-Assistenten, der Mails und Angebotstexte vorschlägt. Er hat aber Kanten.',
      auftrag: 'Entscheide jede Runde: stabilisieren, vereinfachen oder Wünsche der Abteilungen bauen? Alles geht nicht.',
      tipp: 'Ein Wunsch-Feature schafft Nutzen (Nicht-Wollen), macht den MVP aber wackliger.',
      ziele: [{ t: 'Die Systemqualität liegt am Ende bei mindestens 70.', f: S => S.Q >= 70 }, { t: 'Der KI-Assistent war abgesichert, bevor die KI-Panne kam.', f: S => S.f.pokiBeforePanne === true }] },
    HR: { team: 'change', dept: 'ST', titel: 'Personalentwicklung', person: 'Sandra Okafor', icon: '🎓',
      wer: 'Du verantwortest Qualifizierung, Zielvereinbarungen und das Gespräch mit Menschen, die sich Sorgen machen.',
      auftrag: 'Befähige die Leute: Schulung am echten Fall, Key User, Spickzettel. Und kümmere dich um die Angst vor der KI.',
      tipp: 'Schulung für Menschen, die nicht wollen, verpufft. Erst das Wollen klären.',
      ziele: [{ t: 'Nicht-Können liegt im Schnitt der Abteilungen am Ende unter 30.', f: S => avgOps(S, 'K') < 30 }, { t: 'Es gibt mindestens drei Key User.', f: S => S.f.keyUsers >= 3 }] },
    DSB: { team: 'change', dept: 'ST', titel: 'Datenschutzbeauftragter', person: 'Tobias Lang', icon: '🔐',
      wer: 'Du prüfst, was mit Kundendaten und der KI passieren darf. Ohne dich drohen Bußgelder, mit dir gibt es klare Regeln.',
      auftrag: 'Schaffe den Rahmen: Folgenabschätzung, KI-Regeln, kurze Unterweisungen. Unsicherheit ist ein Nicht-Dürfen.',
      tipp: 'Eine Seite klare Regeln wirkt mehr als vierzig Seiten Richtlinie.',
      ziele: [{ t: 'Die Datenschutz-Folgenabschätzung lag vor der ersten Live-Schaltung vor.', f: S => S.f.dsfaBeforeLive === true }, { t: 'Nicht-Dürfen liegt im Schnitt der Abteilungen am Ende unter 30.', f: S => avgOps(S, 'D') < 30 }] },
    BR: { team: 'change', dept: 'ST', titel: 'Betriebsratsvorsitzender', person: 'Rainer Hofmann', icon: '⚖️',
      wer: 'Du vertrittst die Belegschaft. Ein CRM mit KI kann Verhalten und Leistung überwachen, also bestimmst du mit.',
      auftrag: 'Solange keine Betriebsvereinbarung steht, bleibt in allen Abteilungen ein Nicht-Dürfen. Unterschreibe erst, wenn es echte Sicherungen gibt (Rollen & Rechte, KI-Regeln oder eine Zusage der Geschäftsführung). Du kannst den Rollout eine Runde stoppen.',
      tipp: 'Du bist kein Gegner des Projekts. Du bist die Stelle, an der Vertrauen entsteht oder verloren geht.',
      ziele: [{ t: 'Die Betriebsvereinbarung wurde mit echten Sicherungen unterschrieben.', f: S => S.f.bv && S.f.bvSafe }, { t: 'Das Vertrauen im Haus liegt am Ende bei mindestens 50.', f: S => S.T >= 50 }] },

    VL: { team: 'dept', dept: 'AD', lead: true, bar: 'O', titel: 'Vertriebsleiter Außendienst', person: 'Markus Reuter', icon: '🚗',
      wer: 'Du führst 13 Außendienstler und bist selbst der umsatzstärkste. Deine Kontakte hast du im Kopf und in einem Notizbuch.',
      problem: 'Du willst nicht. Du fürchtest Kontrolle über Besuchsberichte und dass dein Wissen dir nicht mehr gehört. Außerdem zählt bei der Provision nur Umsatz, nicht Datenpflege.',
      saetze: ['„Ich verkaufe, ich tippe nicht.“', '„Wer schaut sich eigentlich an, wo ich wann war?“', '„Zeigt mir einen Kunden, den ich dadurch mehr gewinne.“'],
      bord: 'Du gehst an Bord, wenn klar ist, wer was sieht (Rollen & Rechte oder Zusage der Chefin), und wenn sich die Pflege für dich lohnt (Provision, Wunsch-Feature, Beteiligung).' },
    KL: { team: 'dept', dept: 'KS', lead: true, bar: 'W', titel: 'Leiterin Kundenservice', person: 'Ayşe Yıldız', icon: '🎧',
      wer: 'Du leitest elf Leute an Telefon und Postfach. Ihr erfahrt Neuigkeiten meist als Letzte.',
      problem: 'Ihr wisst nichts. Niemand hat erklärt, was sich für den Service ändert, ob die KI Antworten verschickt und was mit euren Textbausteinen passiert.',
      saetze: ['„Ich habe das aus der Rundmail erfahren.“', '„Was genau soll mein Team ab wann anders machen?“', '„Schreibt die KI dann an unsere Kunden?“'],
      bord: 'Du gehst an Bord, wenn jemand deinem Team konkret zeigt und erklärt, was sich ändert (Kommunikation für eure Abteilung, Live-Demo).' },
    IL: { team: 'dept', dept: 'ID', lead: true, bar: 'K', titel: 'Teamleiterin Innendienst', person: 'Petra Sommer', icon: '🖥️',
      wer: 'Dein Team schreibt Angebote. Eure Excel-Vorlagen sind über Jahre gewachsen und blitzschnell.',
      problem: 'Ihr könnt es nicht. Im neuen System dauert alles länger, niemand hat mit echten Angeboten geübt, und Fehler landen direkt beim Kunden.',
      saetze: ['„Grundsätzlich gern, aber wann sollen wir das lernen?“', '„Ich finde im neuen System nichts wieder.“', '„Wer hilft mir, wenn es hakt, während der Kunde wartet?“'],
      bord: 'Du gehst an Bord, wenn ihr am echten Fall üben konntet und jemand greifbar ist (Schulung, Key User, Vereinfachung, Hypercare).' },
    TL: { team: 'dept', dept: 'PT', lead: true, bar: 'D', titel: 'Leiter Projektabwicklung', person: 'Stefan Brucker', icon: '🛠️',
      wer: 'Du disponierst Monteure und Projektleiter. Dein Kalender ist voll, die Baustellen warten nicht.',
      problem: 'Ihr dürft und kommt nicht. Es gibt keine Tablets, keine Zugänge für Monteure und keine Minute im Einsatzplan für die Pflege.',
      saetze: ['„Sagt mir, in welcher Stunde das passieren soll.“', '„Meine Leute haben nicht mal einen Login.“', '„Dafür hat mir niemand etwas freigegeben.“'],
      bord: 'Du gehst an Bord, wenn Geräte und Zugänge da sind und Zeit offiziell freigegeben ist (mobile Zugänge, Übungszeit, Betriebsvereinbarung).' },
    BL: { team: 'dept', dept: 'BV', lead: true, bar: 'D', titel: 'Leiterin Buchhaltung', person: 'Ingrid Vogt', icon: '📒',
      wer: 'Bei dir stimmt jede Zahl. Du haftest mit, wenn Rechnungsdaten falsch oder Kundendaten unsauber verarbeitet werden.',
      problem: 'Du darfst nicht. Ohne Schnittstelle zur Buchhaltung müsstest du doppelt pflegen, und niemand hat geklärt, welche Daten die KI sehen darf.',
      saetze: ['„Ich fasse das nicht an, bevor die Regeln klar sind.“', '„Zwei Systeme für dieselbe Rechnung? Das unterschreibe ich nicht.“', '„Wer haftet, wenn die KI etwas Falsches schreibt?“'],
      bord: 'Du gehst an Bord, wenn die Schnittstelle steht und es klare Datenschutz- und KI-Regeln gibt.' },
    ML: { team: 'dept', dept: 'MK', lead: true, bar: 'K', titel: 'Leiter Marketing', person: 'David Nowak', icon: '📣',
      wer: 'Du wünschst dir seit Jahren saubere Kundendaten. Für dich kann es nicht schnell genug gehen.',
      problem: 'Du bist Befürworter. Deine Gefahr: Du überrennst die anderen mit deiner Begeisterung und unterschätzt deren Sorgen.',
      saetze: ['„Endlich! Warum dauert das so lange?“', '„Die im Außendienst sollen sich nicht so anstellen.“', '„Ich zeige euch gern, was damit geht.“'],
      bord: 'Du bist an Bord. Nutze den Flurfunk im Guten und biete dich als Pilot oder Key User an.' },
    TV: { team: 'dept', dept: 'AD', bar: 'O', titel: 'Top-Verkäuferin Außendienst', person: 'Carola Stein', icon: '🏆',
      wer: 'Du machst ein Fünftel des Umsatzes und bist die heimliche Meinungsführerin. Wenn du nicht mitziehst, zieht keiner mit.',
      problem: 'Du willst nicht. Du siehst keinen Nutzen für dich und empfindest das CRM als Misstrauen gegen deine Arbeit.',
      saetze: ['„Bei mir läuft es doch. Was genau ist das Problem?“', '„Wenn ich Berichte tippen soll, kann ich auch woanders arbeiten.“', '„Fragt uns doch mal, was wir brauchen.“'],
      bord: 'Du gehst an Bord, wenn ihr gefragt wurdet (Beteiligung, Wunsch-Feature) und das System dir beim Kunden wirklich Arbeit abnimmt.' },
    SM: { team: 'dept', dept: 'KS', bar: 'O', titel: 'Langjährige Servicemitarbeiterin', person: 'Gabi Hartmann', icon: '☎️',
      wer: 'Du bist seit 22 Jahren dabei und kennst jeden Stammkunden an der Stimme.',
      problem: 'Du hast Angst. Du liest überall, dass KI Servicejobs ersetzt, und glaubst, du sollst das System anlernen, das dich überflüssig macht.',
      saetze: ['„Ich mache das doch seit zwanzig Jahren gut.“', '„Und in zwei Jahren braucht man uns dann nicht mehr?“', '„Mir hat noch niemand gesagt, was aus uns wird.“'],
      bord: 'Du gehst an Bord, wenn jemand ehrlich mit euch über Arbeitsplätze spricht und du merkst, dass die KI dir Routine abnimmt und nicht dich ersetzt.' },
    AZ: { team: 'dept', dept: 'ID', bar: 'K', titel: 'Auszubildender im Innendienst', person: 'Finn Albrecht', icon: '🌱',
      wer: 'Du bist im zweiten Lehrjahr, technisch fit und findest Excel-Listen aus 2009 befremdlich.',
      problem: 'Du würdest gern, traust dich aber nicht vor. Die Erfahrenen im Team belächeln das neue System, und du willst es dir mit niemandem verscherzen.',
      saetze: ['„Ich könnte das den anderen zeigen, wenn mich jemand lässt.“', '„Frau Sommer sagt, wir haben dafür keine Zeit.“'],
      bord: 'Du bist der geborene Key User. Melde dich, sobald dir jemand Rückendeckung gibt.' },
    MO: { team: 'dept', dept: 'PT', bar: 'K', titel: 'Monteur und Vorarbeiter', person: 'Dragan Petrović', icon: '🔧',
      wer: 'Du arbeitest auf Baustellen, nicht am Schreibtisch. Dein Werkzeug ist die Rohrzange, dein Büro der Transporter.',
      problem: 'Du kannst und kommst nicht. Kleine Felder, viele Pflichtangaben, kein Empfang im Keller. Für dich ist das ein Büro-Tool.',
      saetze: ['„Mit dreckigen Händen tippe ich gar nichts.“', '„Zeigt mir das einmal am echten Auftrag, dann sehen wir weiter.“'],
      bord: 'Du gehst an Bord, wenn es mobil funktioniert, radikal einfach ist und dir jemand am echten Auftrag zeigt, wie es geht.' },
    JA: { team: 'dept', dept: 'AD', bar: 'W', titel: 'Junger Außendienstler', person: 'Nico Brandl', icon: '🧳',
      wer: 'Du bist seit einem Jahr dabei und hast noch kein dickes Kundenbuch. Ein gutes CRM würde dir eher helfen.',
      problem: 'Du weißt zu wenig und stehst zwischen den Stühlen. Die alten Hasen lehnen ab, und du willst nicht als Streber gelten.',
      saetze: ['„Ich fände es eigentlich praktisch, aber sag das mal laut im Team.“', '„Was bringt mir das konkret beim Kunden?“'],
      bord: 'Du gehst an Bord, sobald dir jemand den Nutzen zeigt und du im Team nicht allein dastehst.' },
    SB: { team: 'dept', dept: 'BV', bar: 'W', titel: 'Sachbearbeiter Verwaltung', person: 'Holger Fenn', icon: '🗂️',
      wer: 'Du pflegst Stammdaten, Verträge und Mahnungen. Änderungen erreichen dich meist als fertige Tatsache.',
      problem: 'Du weißt nicht, was „KI-unterstützt“ für deine Arbeit bedeutet, und wartest ab, was deine Chefin sagt.',
      saetze: ['„Solange Frau Vogt nichts sagt, mache ich weiter wie bisher.“', '„Was davon betrifft mich überhaupt?“'],
      bord: 'Du gehst an Bord, wenn du weißt, was sich für dich ändert, und deine Chefin grünes Licht gibt.' },
    MC: { team: 'dept', dept: 'MK', bar: 'K', titel: 'Kampagnenmanagerin', person: 'Sophie Arendt', icon: '✉️',
      wer: 'Du baust Newsletter und Messeeinladungen und kämpfst jeden Monat mit veralteten Adresslisten.',
      problem: 'Du bist Befürworterin, brauchst aber saubere Daten. Ohne Datenpflege der anderen bleibt dein Nutzen aus.',
      saetze: ['„Wenn der Außendienst nichts einträgt, ist mein Newsletter wertlos.“', '„Ich helfe gern beim Erklären.“'],
      bord: 'Du bist an Bord. Hilf anderen und erzähle weiter, was gut läuft.' }
  };
  // Reihenfolge der Vergabe: Change-Team und Abteilungen wechseln sich ab
  const ROLE_ORDER = ['CL', 'VL', 'GF', 'KL', 'IT', 'IL', 'BR', 'TL', 'HR', 'BL', 'PO', 'TV', 'DSB', 'SM', 'ML', 'MO', 'AZ', 'JA', 'SB', 'MC'];
  const MERGE = ['GF', 'IT', 'HR', 'PO', 'DSB'];
  const EXTRA_NAMES = ['Kim Seidel', 'Robin Aksoy', 'Alex Jung', 'Toni Bauer', 'Sascha Lenz', 'Luca Marx', 'Chris Engel', 'Mika Roth', 'Jona Wolf', 'Nele Kraft', 'Eda Schulz', 'Ben Thiel', 'Mara Voss', 'Ole Hahn', 'Ida Brock', 'Tim Sauer', 'Pia Lorenz', 'Jan Pohl', 'Lena Witt', 'Emre Kaya'];
  const EXTRA_DEPTS = ['AD', 'KS', 'PT', 'ID', 'BV'];

  function getRole(id) {
    if (ROLES[id]) return Object.assign({ id }, ROLES[id], ROLES[id].team === 'dept' ? { ziele: [zielAnliegen(ROLES[id].dept, ROLES[id].bar), zielNichtUeberrollt(ROLES[id].dept)] } : {});
    const m = /^X_([A-Z]{2})_(\d+)$/.exec(id || '');
    if (!m) return null;
    const dept = m[1], i = +m[2], D = DEPTS[dept];
    const bar = BK[D.b.indexOf(Math.max.apply(null, D.b))];
    return {
      id, team: 'dept', dept, bar, titel: 'Mitarbeiter:in ' + D.kurz, person: EXTRA_NAMES[i % EXTRA_NAMES.length], icon: D.icon,
      wer: 'Du arbeitest seit einigen Jahren in der Abteilung ' + D.name + '. Du machst deine Arbeit gut und hast die Rundmail am Freitag gelesen.',
      problem: 'In deiner Abteilung ist die größte Hürde: ' + BN[bar] + '. ' + BHELP[bar].split(' Hilft')[0],
      saetze: [QUOTES[dept][bar]],
      bord: 'Du gehst an Bord, wenn diese Hürde in deiner Abteilung spürbar kleiner geworden ist.',
      ziele: [zielAnliegen(dept, bar), zielNichtUeberrollt(dept)]
    };
  }

  /* --------------------------------------------------------------- Maßnahmen */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function adj(S, ds, k, v) { if (v < 0) v *= EFF; ds.forEach(id => { const d = S.d[id]; d.b[k] = clamp(Math.round(d.b[k] + v), 0, 100); }); }
  const live = S => ALL.filter(id => S.d[id].live);
  const liveOps = S => OPS.filter(id => S.d[id].live);
  const total = S => ALL.reduce((s, id) => s + S.d[id].users, 0);
  const topB = d => BK.slice().sort((a, b) => d.b[b] - d.b[a]);
  const level = v => v >= 65 ? 'hoch' : v >= 40 ? 'mittel' : 'niedrig';
  const T = (S, v) => { S.T = clamp(Math.round(S.T + v), 0, 100); };
  const Qd = (S, v) => { S.Q = clamp(Math.round(S.Q + v), 0, 100); };
  function insight(S, dept, full) {
    const d = S.d[dept], t = topB(d);
    const txt = full
      ? DEPTS[dept].kurz + ': ' + BK.map(k => BN[k] + ' ' + level(d.b[k])).join(' · ') + '. O-Ton: ' + QUOTES[dept][t[0]]
      : DEPTS[dept].kurz + ': größte Hürde vermutlich ' + BN[t[0]] + ' (' + level(d.b[t[0]]) + ').';
    S.ins.push({ r: S.round, dept, txt });
    if (S.ins.length > 40) S.ins.shift();
  }
  const dn = id => DEPTS[id].kurz;

  // r: Rollen-Schlüssel, c: Kosten, tg: braucht Ziel-Abteilung, min: früheste Runde, fx(S, {t, m, p}) -> Ergebnistext
  const A = {
    // --- alle im Change-Team
    ct_kaffee: { r: 'CT', n: 'Zuhören: Kaffee-Runde in einer Abteilung', c: 0, tg: 1, d: 'Kostet nichts außer Zeit. Du erfährst die vermutlich größte Hürde. Senkt etwas Nicht-Wollen und Nicht-Wissen.', fx: (S, c) => { adj(S, [c.t], 'O', -3 * c.m); adj(S, [c.t], 'W', -2 * c.m); insight(S, c.t, false); return 'Kaffee-Runde im Bereich ' + dn(c.t) + '. Eine neue Erkenntnis liegt vor.'; } },
    // --- Change-Lead
    cl_interview: { r: 'CL', n: 'Interviews führen', c: 1, tg: 1, d: 'Vollständiges Bild aller vier Hürden einer Abteilung mit O-Ton.', fx: (S, c) => { adj(S, [c.t], 'O', -4 * c.m); adj(S, [c.t], 'W', -4 * c.m); insight(S, c.t, true); return 'Interviews im Bereich ' + dn(c.t) + ' geführt. Das Hürdenprofil liegt vor.'; } },
    cl_komm: { r: 'CL', n: 'Zielgruppengenaue Kommunikation', c: 2, tg: 1, d: 'Was ändert sich für genau diese Abteilung, ab wann, mit welchem Nutzen? Wirkt stark auf Nicht-Wissen.', fx: (S, c) => { adj(S, [c.t], 'W', -26 * c.m); return dn(c.t) + ' weiß jetzt, was sich konkret ändert.'; } },
    cl_betei: { r: 'CL', n: 'Beteiligungs-Workshop', c: 3, tg: 1, d: '„Was muss Lotse für euch können?“ Wirkt stark auf Nicht-Wollen.', fx: (S, c) => { adj(S, [c.t], 'O', -22 * c.m); adj(S, [c.t], 'W', -8 * c.m); T(S, 2); return dn(c.t) + ' wurde gefragt und gehört. Das Nicht-Wollen sinkt.'; } },
    cl_quick: { r: 'CL', n: 'Schnellen Erfolg sichtbar machen', c: 1, min: 3, d: 'Wirkt nur, wenn mindestens eine Abteilung live ist und dort über die Hälfte Lotse nutzt. Sonst wirkt es wie Schönfärberei.', fx: (S, c) => { const ok = liveOps(S).some(id => pct(S, id) >= 0.5); if (ok) { adj(S, OPS, 'O', -8 * c.m); T(S, 5 * c.m); return 'Ein echter Erfolg macht die Runde. Das Vertrauen steigt.'; } T(S, -6); return 'Es wurde ein Erfolg gefeiert, den niemand sieht. Das kostet Vertrauen.'; } },
    cl_puls: { r: 'CL', n: 'Puls-Check in allen Abteilungen', c: 2, d: 'Kurze anonyme Umfrage. Zeigt für jede Abteilung die größte Hürde.', fx: (S, c) => { OPS.forEach(id => insight(S, id, false)); T(S, 2); return 'Puls-Check ausgewertet. Für jede Abteilung liegt die größte Hürde vor.'; } },
    // --- Geschäftsführung
    gf_vision: { r: 'GF', n: 'Das Warum persönlich erklären (Betriebsversammlung)', c: 1, d: 'Senkt Nicht-Wissen überall und etwas Nicht-Wollen. Stärkt Vertrauen.', fx: (S, c) => { adj(S, ALL, 'W', -14 * c.m); adj(S, OPS, 'O', -5 * c.m); T(S, 5 * c.m); return 'Die Geschäftsführerin erklärt persönlich, warum Lotse kommt.'; } },
    gf_zusage: { r: 'GF', n: 'Zusage: keine Leistungskontrolle mit CRM-Daten', c: 0, once: 1, d: 'Öffentliche, verbindliche Zusage. Senkt Nicht-Wollen (besonders im Außendienst). Achtung: Späterer Druck wäre Wortbruch.', fx: (S, c) => { S.f.zusage = true; adj(S, ['AD'], 'O', -12); adj(S, OPS, 'O', -4); adj(S, OPS, 'D', -6); T(S, 5); return 'Zusage der Geschäftsführung: keine Leistungs- und Verhaltenskontrolle mit CRM-Daten.'; } },
    gf_zeit: { r: 'GF', n: 'Übungszeit freigeben (2 Stunden pro Woche)', c: 6, once: 1, d: 'Offiziell freigestellte Zeit. Senkt Nicht-Dürfen überall und Nicht-Können.', fx: (S, c) => { S.f.zeit = true; adj(S, OPS, 'D', -14); adj(S, OPS, 'K', -8); return 'Zwei Stunden Übungszeit pro Woche sind offiziell freigegeben.'; } },
    gf_vorbild: { r: 'GF', n: 'Vorleben: Zahlen nur noch aus Lotse', c: 1, min: 3, d: 'Die Chefin arbeitet sichtbar selbst im System und fragt in Meetings nach Lotse-Daten.', fx: (S, c) => { adj(S, OPS, 'O', -8 * c.m); adj(S, ['ST'], 'K', -10); T(S, 3 * c.m); return 'Die Geschäftsführerin arbeitet sichtbar selbst mit Lotse.'; } },
    gf_druck: { r: 'GF', n: 'Ansage: Nutzung ist ab sofort Pflicht', c: 0, min: 3, d: 'Bringt sofort mehr Logins, aber Scheinnutzung. Nicht-Wollen steigt, Vertrauen sinkt.', fx: (S, c) => { S.f.druck = true; adj(S, OPS, 'O', 12); T(S, S.f.zusage ? -16 : -10); return S.f.zusage ? 'Pflicht-Ansage trotz früherer Zusage. Das wird als Wortbruch empfunden.' : 'Pflicht-Ansage der Geschäftsführung. Es wird eingeloggt, aber nicht gearbeitet.'; } },
    gf_budget: { r: 'GF', n: 'Zusatzbudget freigeben', c: 0, once: 1, d: '15 Budgetpunkte zusätzlich. Die Bank wird nachfragen.', fx: (S, c) => { S.f.budgetPlus = true; S.budget += 15; return 'Die Geschäftsführung gibt 15 Budgetpunkte zusätzlich frei.'; } },
    gf_alt: { r: 'GF', n: 'Altsysteme abschalten (Excel-Listen nur noch lesbar)', c: 0, min: 4, once: 1, d: 'Solange die alten Listen parallel laufen, bleibt die Nutzung gedeckelt. Zu frühes Abschalten verbrennt Brücken.', fx: (S, c) => { S.f.alt = true; const bad = OPS.filter(id => !S.d[id].live || S.d[id].b.K > 55); if (bad.length) { adj(S, bad, 'O', 10); T(S, -8); return 'Altsysteme abgeschaltet. Für ' + bad.map(dn).join(', ') + ' kam das zu früh.'; } T(S, 2); return 'Altsysteme abgeschaltet. Alle waren bereit, Lotse ist jetzt die einzige Quelle.'; } },
    // --- IT
    it_migr: { r: 'IT', n: 'Daten bereinigen und sauber migrieren', c: 4, d: 'Dubletten raus, Ansprechpartner aktuell. Hebt die Systemqualität deutlich.', fx: (S, c) => { S.f.migr = true; Qd(S, 15 * c.m); return 'Die Altdaten sind bereinigt und migriert. Die Systemqualität steigt.'; } },
    it_rechte: { r: 'IT', n: 'Rollen & Rechte: wer sieht was', c: 2, once: 1, d: 'Transparentes Rechtekonzept. Senkt Nicht-Dürfen und nimmt dem Kontrollverdacht die Grundlage.', fx: (S, c) => { S.f.rechte = true; adj(S, OPS, 'D', -12); adj(S, ['AD'], 'O', -10); return 'Das Rechtekonzept steht: Jede Person sieht, wer welche Daten einsehen kann.'; } },
    it_mobil: { r: 'IT', n: 'Mobile Zugänge und Tablets', c: 5, once: 1, d: 'Für Technik und Außendienst. Senkt dort Nicht-Dürfen stark.', fx: (S, c) => { adj(S, ['PT'], 'D', -30); adj(S, ['AD'], 'D', -18); adj(S, ['PT', 'AD'], 'K', -5); return 'Technik und Außendienst haben Tablets und mobile Zugänge.'; } },
    it_schnitt: { r: 'IT', n: 'Schnittstelle zur Buchhaltung', c: 4, once: 1, d: 'Keine Doppelpflege mehr. Senkt Nicht-Dürfen in der Verwaltung stark und hilft dem Innendienst.', fx: (S, c) => { adj(S, ['BV'], 'D', -30); adj(S, ['ID'], 'K', -10); adj(S, ['BV'], 'K', -8); return 'Die Schnittstelle zur Buchhaltung läuft. Keine Doppelpflege mehr.'; } },
    it_hyper: { r: 'IT', n: 'Hypercare: tägliche Sprechstunde und Sofort-Support', c: 3, min: 3, d: 'Gilt für diese Runde. Fängt die Last frisch live geschalteter Abteilungen ab und senkt dort Nicht-Können.', fx: (S, c) => { S.f.hyper = true; adj(S, liveOps(S), 'K', -8); return 'Hypercare läuft: tägliche Sprechstunde und schnelle Hilfe.'; } },
    it_rollback: { r: 'IT', n: 'Rückweg vorbereiten (Rollback-Plan)', c: 2, once: 1, d: 'Wenn etwas schiefgeht, halbiert sich der Vertrauensschaden.', fx: (S, c) => { S.f.rollback = true; if (!live(S).length) S.f.rbBeforeLive = true; return 'Der Rollback-Plan steht. Im Notfall gibt es einen geordneten Weg zurück.'; } },
    // --- Product Owner
    po_bug: { r: 'PO', n: 'Stabilisieren: Fehler beheben statt Neues bauen', c: 3, d: 'Hebt die Systemqualität.', fx: (S, c) => { Qd(S, 12 * c.m); return 'Der MVP wurde stabilisiert.'; } },
    po_ki: { r: 'PO', n: 'KI-Assistent absichern (Quellen zeigen, Mensch gibt frei)', c: 3, once: 1, d: 'Nichts geht ohne menschliche Freigabe an Kunden. Stärkt Vertrauen und schützt vor KI-Pannen.', fx: (S, c) => { S.f.poki = true; if (!S.f.panne) S.f.pokiBeforePanne = true; T(S, 6); adj(S, OPS, 'O', -6); Qd(S, 4); return 'Der KI-Assistent zeigt Quellen, und kein Text geht ohne Freigabe raus.'; } },
    po_feature: { r: 'PO', n: 'Wunsch-Funktion einer Abteilung bauen', c: 4, tg: 1, d: 'Schafft echten Nutzen: senkt Nicht-Wollen dort stark. Macht den MVP aber wackliger.', fx: (S, c) => { S.f.feature = (S.f.feature || 0) + 1; adj(S, [c.t], 'O', -18 * c.m); adj(S, [c.t], 'W', -5); Qd(S, -5); return dn(c.t) + ' bekommt die gewünschte Funktion. Der MVP wird dadurch etwas wackliger.'; } },
    po_einfach: { r: 'PO', n: 'Vereinfachen: Pflichtfelder halbieren, Vorlagen anlegen', c: 3, d: 'Senkt Nicht-Können überall.', fx: (S, c) => { adj(S, OPS, 'K', -12 * c.m); return 'Lotse ist einfacher geworden: weniger Pflichtfelder, fertige Vorlagen.'; } },
    po_demo: { r: 'PO', n: 'Live-Demo am echten Fall einer Abteilung', c: 1, tg: 1, d: 'Zeigt den Nutzen an einem echten Vorgang. Senkt Nicht-Wissen und etwas Nicht-Können.', fx: (S, c) => { adj(S, [c.t], 'W', -16 * c.m); adj(S, [c.t], 'K', -5 * c.m); return 'Live-Demo im Bereich ' + dn(c.t) + ' an einem echten Vorgang.'; } },
    // --- Personal
    hr_schul: { r: 'HR', n: 'Schulung am echten Fall', c: 3, tg: 1, d: 'Wirkt stark auf Nicht-Können. Wer nicht will, sitzt die Schulung nur ab.', fx: (S, c) => { const d = S.d[c.t]; if (d.b.O > 60) { adj(S, [c.t], 'K', -12 * c.m); adj(S, [c.t], 'O', 5); return 'Schulung im Bereich ' + dn(c.t) + '. Die meisten saßen sie nur ab: Das Problem war nicht das Können.'; } adj(S, [c.t], 'K', -28 * c.m); return 'Schulung im Bereich ' + dn(c.t) + ' am echten Fall. Das Nicht-Können sinkt deutlich.'; } },
    hr_key: { r: 'HR', n: 'Key User benennen und freistellen', c: 3, tg: 1, d: 'Eine Person aus der Abteilung hilft den anderen. Erhöht dauerhaft die Support-Kapazität. Wirkt doppelt, wenn sich dort jemand freiwillig gemeldet hat.', fx: (S, c) => { S.f.keyUsers++; const v = S.f.volunteer[c.t] ? 2 : 1; adj(S, [c.t], 'K', -10 * v * c.m); adj(S, [c.t], 'O', -6 * v * c.m); return 'Key User im Bereich ' + dn(c.t) + ' benannt' + (v > 1 ? ' (eine Freiwillige oder ein Freiwilliger: wirkt doppelt).' : '.'); } },
    hr_spick: { r: 'HR', n: 'Spickzettel und Kurzvideos', c: 1, d: 'Senkt Nicht-Können ein wenig, überall.', fx: (S, c) => { adj(S, OPS, 'K', -7 * c.m); return 'Spickzettel und Kurzvideos sind verteilt.'; } },
    hr_angst: { r: 'HR', n: 'Offener Dialog: Was übernimmt die KI, was nicht?', c: 2, d: 'Ehrliches Gespräch über Arbeitsplätze. Senkt Nicht-Wollen, besonders im Service.', fx: (S, c) => { adj(S, ['KS'], 'O', -22 * c.m); adj(S, OPS, 'O', -6 * c.m); T(S, 3); return 'Offener Dialog über KI und Arbeitsplätze. Vor allem im Service fällt eine Last ab.'; } },
    hr_ziele: { r: 'HR', n: 'Zielvereinbarung anpassen: Datenpflege zählt mit', c: 3, once: 1, d: 'Im Vertrieb zählt künftig nicht nur Umsatz. Senkt Nicht-Wollen im Außen- und Innendienst.', fx: (S, c) => { adj(S, ['AD'], 'O', -18); adj(S, ['ID'], 'O', -10); return 'Die Zielvereinbarungen im Vertrieb sind angepasst: Datenpflege zählt mit.'; } },
    // --- Datenschutz
    ds_dsfa: { r: 'DSB', n: 'Datenschutz-Folgenabschätzung und Auftragsverarbeitung', c: 2, once: 1, d: 'Pflicht bei KI mit Kundendaten. Senkt Nicht-Dürfen und schützt vor einem bösen Erwachen.', fx: (S, c) => { S.f.dsfa = true; if (!live(S).length) S.f.dsfaBeforeLive = true; adj(S, OPS, 'D', -10); T(S, 3); return 'Die Datenschutz-Folgenabschätzung liegt vor.'; } },
    ds_regeln: { r: 'DSB', n: 'KI-Regeln auf einer Seite', c: 2, once: 1, d: 'Was darf in die KI, was nicht, wer gibt frei? Senkt Nicht-Dürfen überall.', fx: (S, c) => { S.f.regeln = true; adj(S, OPS, 'D', -16); adj(S, OPS, 'W', -4); return 'Die KI-Regeln passen auf eine Seite und hängen an jeder Kaffeemaschine.'; } },
    ds_unter: { r: 'DSB', n: 'Kurz-Unterweisung für eine Abteilung', c: 1, tg: 1, d: '20 Minuten: KI und Kundendaten im Alltag. Senkt dort Nicht-Dürfen.', fx: (S, c) => { adj(S, [c.t], 'D', -15 * c.m); adj(S, [c.t], 'K', -4 * c.m); return 'Kurz-Unterweisung im Bereich ' + dn(c.t) + '.'; } },
    // --- Betriebsrat
    br_bv: { r: 'BR', n: 'Betriebsvereinbarung unterschreiben', c: 0, once: 1, d: 'Hebt das formale Nicht-Dürfen in allen Abteilungen auf. Unterschreibe nur mit echten Sicherungen.', fx: (S, c) => signBV(S, false) },
    br_stop: { r: 'BR', n: 'Einspruch: Live-Schaltungen diese Runde stoppen', c: 0, min: 3, d: 'Dein schärfstes Mittel. In dieser Runde geht keine Abteilung live.', fx: (S, c) => { T(S, -2); return 'Der Betriebsrat legt Einspruch ein. In dieser Runde geht keine Abteilung live.'; } },
    br_sprech: { r: 'BR', n: 'Sprechstunde: Sorgen sammeln und weitergeben', c: 0, d: 'Zeigt dem Change-Team die größte Hürde der zwei kritischsten Abteilungen. Senkt etwas Nicht-Wollen.', fx: (S, c) => { adj(S, OPS, 'O', -4 * c.m); OPS.slice().sort((a, b) => maxB(S.d[b]) - maxB(S.d[a])).slice(0, 2).forEach(id => insight(S, id, false)); return 'Sprechstunde des Betriebsrats. Zwei Erkenntnisse gehen ans Change-Team.'; } },
    br_info: { r: 'BR', n: 'Belegschaft informieren: „Wir stehen dahinter“', c: 0, d: 'Wirkt nur mit unterschriebener Betriebsvereinbarung. Senkt Nicht-Wollen überall.', fx: (S, c) => { if (!S.f.bv) return 'Der Betriebsrat kann noch nichts empfehlen: Es gibt keine Betriebsvereinbarung.'; adj(S, OPS, 'O', -10 * c.m); T(S, 4 * c.m); return 'Der Betriebsrat empfiehlt der Belegschaft die Nutzung.'; } },
    // --- Mitarbeitende
    d_test: { r: 'DEPT', n: 'Ernsthaft ausprobieren', c: 0, d: 'Du arbeitest wirklich mit Lotse. Zählt als Nutzung und macht es Kolleg:innen leichter.', fx: (S, c) => { const d = S.d[c.d]; if (!d.live) { adj(S, [c.d], 'W', -3 * c.s); return null; } d.mod += 1; adj(S, [c.d], 'K', -4 * c.s); return null; } },
    d_melden: { r: 'DEPT', n: 'Anliegen offiziell ansprechen', c: 0, d: 'Du sagst dem Change-Team offen, was eure größte Hürde ist. Das Team bekommt eine Erkenntnis.', fx: (S, c) => { insight(S, c.d, true); adj(S, [c.d], 'O', -4 * c.s); return 'Aus dem Bereich ' + dn(c.d) + ' kommt eine offene Rückmeldung ans Change-Team.'; } },
    d_flur_neg: { r: 'DEPT', n: 'Flurfunk: Bedenken weitertragen', c: 0, tg: 1, d: 'Du erzählst in einer anderen Abteilung, was bei euch schlecht läuft. Dort steigt das Nicht-Wollen.', fx: (S, c) => { adj(S, [c.t], 'O', 7 * c.s); T(S, -1 * c.s); return 'Flurfunk: Im Bereich ' + dn(c.t) + ' machen Bedenken die Runde.'; } },
    d_flur_pos: { r: 'DEPT', n: 'Flurfunk: Gutes weitererzählen', c: 0, tg: 1, d: 'Du erzählst in einer anderen Abteilung, was gut läuft. Wirkt nur halb, wenn es bei euch selbst noch hakt.', fx: (S, c) => { const h = maxB(S.d[c.d]) > 60 ? 0.5 : 1; adj(S, [c.t], 'O', -6 * c.s * h); adj(S, [c.t], 'W', -4 * c.s * h); return 'Flurfunk: Im Bereich ' + dn(c.t) + ' hört man Gutes über Lotse.'; } },
    d_schatten: { r: 'DEPT', n: 'Schattenliste weiterführen', c: 0, min: 3, d: 'Du pflegst deine eigene Liste weiter und trägst im CRM nur das Nötigste ein. Spart dir Zeit, kostet Nutzung.', fx: (S, c) => { S.d[c.d].mod -= 1; return null; } },
    d_key: { r: 'DEPT', n: 'Als Key User melden', c: 0, d: 'Du bietest an, Kolleg:innen zu helfen. Wirkt richtig, wenn die Personalentwicklung dich benennt und freistellt.', fx: (S, c) => { S.f.volunteer[c.d] = true; adj(S, [c.d], 'K', -4 * c.s); return 'Im Bereich ' + dn(c.d) + ' meldet sich jemand freiwillig als Key User.'; } },
    d_helfen: { r: 'DEPT', n: 'Kolleg:innen helfen', c: 0, min: 3, d: 'Du zeigst anderen, wie es geht. Senkt Nicht-Können in deiner Abteilung.', fx: (S, c) => { adj(S, [c.d], 'K', -7 * c.s); return null; } },
    // --- Abteilungsleitungen zusätzlich
    l_prio: { r: 'LEAD', n: 'Team-Ansage: „Lotse hat Priorität, ich lebe es vor“', c: 0, d: 'Du stellst dich sichtbar hinter die Einführung. Senkt Nicht-Wollen und Nicht-Dürfen in deiner Abteilung.', fx: (S, c) => { adj(S, [c.d], 'O', -10); adj(S, [c.d], 'D', -10); return 'Die Leitung im Bereich ' + dn(c.d) + ' stellt sich sichtbar hinter Lotse.'; } },
    l_block: { r: 'LEAD', n: 'Team schützen: „Erst das Tagesgeschäft“', c: 0, d: 'Du hältst deinem Team den Rücken frei. In deiner Abteilung steigt das Nicht-Dürfen.', fx: (S, c) => { adj(S, [c.d], 'D', 12); adj(S, [c.d], 'O', 4); return 'Die Leitung im Bereich ' + dn(c.d) + ' gibt die Parole aus: erst das Tagesgeschäft.'; } }
  };

  function signBV(S, auto) {
    S.f.bv = true; S.f.bvSafe = !!(S.f.rechte || S.f.regeln || S.f.zusage);
    adj(S, OPS, 'D', -18); T(S, S.f.bvSafe ? 8 : -4);
    if (auto) return 'Der Betriebsrat unterschreibt die Betriebsvereinbarung, nachdem Sicherungen vorliegen.';
    return S.f.bvSafe ? 'Die Betriebsvereinbarung ist unterschrieben, mit echten Sicherungen.' : 'Die Betriebsvereinbarung ist unterschrieben, aber ohne Sicherungen. In der Belegschaft wird gemurrt.';
  }

  /* -------------------------------------------------------------- Ereignisse */
  const RN = [null,
    { w: 'Woche 1–2', ph: 'Auftauen', t: 'Lage erkunden' },
    { w: 'Woche 3', ph: 'Auftauen', t: 'Kommunikation und Regeln' },
    { w: 'Woche 4–5', ph: 'Verändern', t: 'Pilot oder Big Bang?' },
    { w: 'Woche 6–7', ph: 'Verändern', t: 'Go oder No-Go für die nächste Welle' },
    { w: 'Woche 8–9', ph: 'Verändern', t: 'Rollout und Hypercare' },
    { w: 'Woche 10–12', ph: 'Einfrieren', t: 'Verankern' }];

  const EV = [null,
    S => ({ titel: 'Freitag, 17:42 Uhr: die Rundmail', text: '„Liebe Kolleginnen und Kollegen, ab Woche 4 arbeiten wir mit Lotse, unserem neuen KI-gestützten CRM. Bis Woche 12 sollen mindestens 80 % von uns damit arbeiten. Details folgen.“ Mehr steht nicht drin. Am Montag redet die ganze Firma darüber, nur nicht miteinander.', folge: 'Der MVP ist erst ab Woche 4 einsatzbereit. Jetzt geht es darum, herauszufinden, was die Abteilungen wirklich bewegt.' }),
    S => { if (S.f.zusage || S.f.rechte) return { titel: 'Ein Gerücht verpufft', text: 'Im Außendienst kommt das Gerücht auf, die Geschäftsführung wolle mit Lotse Besuchsberichte kontrollieren. Es hält sich nicht: Die Zusagen und Regeln von letzter Woche sind bekannt.', folge: 'Keine Auswirkung. Frühe Klarheit zahlt sich aus.' }; adj(S, ['AD'], 'O', 8); adj(S, OPS, 'D', 5); return { titel: 'Gerücht: „Die KI liest mit“', text: 'Im Außendienst heißt es, die Geschäftsführung wolle mit Lotse auswerten, wer wann bei welchem Kunden war. Bis Mittag kennt das Gerücht jede Abteilung.', folge: 'Nicht-Wollen im Außendienst steigt, überall wächst die Unsicherheit, was erlaubt ist.' }; },
    S => { if (S.f.zeit) return { titel: 'Der MVP ist da, der Quartalsendspurt auch', text: 'Lotse ist einsatzbereit. Gleichzeitig beginnt im Vertrieb der Quartalsendspurt. Weil Übungszeit offiziell freigegeben ist, bleibt trotzdem Luft.', folge: 'Ab jetzt kann der Change-Lead Abteilungen live schalten. Wer zu viele auf einmal schaltet, überlastet den Support.' }; adj(S, ['AD', 'ID'], 'D', 10); return { titel: 'Der MVP ist da, der Quartalsendspurt auch', text: 'Lotse ist einsatzbereit. Gleichzeitig beginnt im Vertrieb der Quartalsendspurt. „Dafür habe ich jetzt wirklich keine Zeit“ ist der Satz der Woche.', folge: 'Nicht-Dürfen steigt im Außen- und Innendienst (keine Zeit). Ab jetzt kann der Change-Lead Abteilungen live schalten.' }; },
    S => { S.f.panne = true; const l = liveOps(S); const wo = l.length ? 'im Bereich ' + dn(l[0]) : 'in der Testumgebung'; if (S.f.poki) { T(S, -2); return { titel: 'KI-Panne abgefangen', text: 'Der KI-Assistent schlägt ' + wo + ' ein Angebot mit dem Rabatt eines anderen Kunden vor. Der Freigabe-Schritt fängt den Fehler ab, bevor etwas rausgeht.', folge: 'Kaum Schaden. Die Absicherung des KI-Assistenten hat gewirkt.' }; } const loss = S.f.rollback ? -6 : -12; T(S, loss); adj(S, l.length ? l : OPS, 'O', 8); return { titel: 'KI-Panne: falscher Rabatt beim Kunden', text: 'Der KI-Assistent schreibt ' + wo + ' ein Angebot mit dem Rabatt eines anderen Kunden. Die Mail geht raus. Der Kunde ruft an, die Geschichte macht die Runde.', folge: 'Das Vertrauen sinkt' + (S.f.rollback ? ' (dank Rollback-Plan nur halb so stark)' : '') + ', das Nicht-Wollen steigt.' }; },
    S => { const tx = []; let fo = []; if (!S.f.migr) { Qd(S, -12); T(S, -6); tx.push('Im System tauchen Kunden doppelt und dreifach auf, mit drei verschiedenen Ansprechpartnern. „Dem System kann man nicht trauen.“'); fo.push('Systemqualität und Vertrauen sinken (Altdaten wurden nie bereinigt)'); } if (S.f.keyUsers < 2) { S.f.capMinus = 8; tx.push('Die einzige Person, die allen hilft, ist krank. Fragen bleiben tagelang liegen.'); fo.push('die Support-Kapazität sinkt in dieser Runde (zu wenige Key User)'); } if (!tx.length) return { titel: 'Woche 8: ruhige See', text: 'Die Daten sind sauber, und in den Abteilungen gibt es genug Key User. Fragen werden am selben Tag beantwortet.', folge: 'Keine Störung. Gute Vorbereitung ist unsichtbar, wenn sie wirkt.' }; return { titel: 'Woche 8: Es knirscht im Alltag', text: tx.join(' '), folge: fo.join('; ') + '.' }; },
    S => { if (S.T >= 55) return { titel: 'Der Alltag kehrt zurück', text: 'Das Projekt ist nicht mehr neu. Die Aufmerksamkeit der Geschäftsführung wandert zum nächsten Thema. Weil das Vertrauen im Haus stabil ist, bleiben die meisten dabei.', folge: 'Letzte Runde. Was jetzt nicht verankert wird, rutscht zurück: Altsysteme, Zielvereinbarungen, sichtbare Erfolge.' }; adj(S, liveOps(S), 'O', 7); return { titel: 'Der Alltag kehrt zurück', text: 'Das Projekt ist nicht mehr neu. Die Aufmerksamkeit der Geschäftsführung wandert weiter. In den Abteilungen tauchen die alten Excel-Listen wieder auf.', folge: 'Bei niedrigem Vertrauen rutschen Abteilungen zurück: Das Nicht-Wollen steigt. Letzte Runde zum Verankern.' }; }
  ];

  const MOD = [null,
    { lage: 'Lasst die Rundmail wirken. Frage in die Runde: „Wie habt ihr in eurer Rolle davon erfahren, und was war euer erster Gedanke?“ Die Abteilungsrollen antworten in ihrer Rolle, ohne ihr eigentliches Problem zu nennen.', aktion: 'Das Change-Team sollte jetzt zuhören statt handeln. Wer sofort schult, schult am Problem vorbei.', ergebnis: 'Frage ans Change-Team: „Was wisst ihr jetzt, was vermutet ihr nur?“' },
    { lage: 'Betriebsversammlung: Das Change-Team stellt sich drei Minuten den Fragen der Belegschaft. Achte darauf, wer ausweicht.', aktion: 'Hinweis ans Change-Team: Regeln und Zusagen vor dem Start sind günstig. Nachher sind sie teuer.', ergebnis: 'Theoriebezug: Lewin, Auftauen. Wurde das Warum erklärt? Gibt es eine Betriebsvereinbarung?' },
    { lage: 'Die Schlüsselfrage der Woche: Pilot oder Big Bang? Lass das Change-Team laut begründen, welche Abteilung zuerst live geht und warum. Die Abteilungen dürfen widersprechen.', aktion: 'Der Change-Lead schaltet live. Der Betriebsrat kann stoppen.', ergebnis: 'Frage: „Warum diese Abteilung zuerst?“ Bezug: Rollout-Strategien und Hypercare aus Mission 2.' },
    { lage: 'Krisensitzung zur KI-Panne: Wer sagt was, wem, wann? Lass die Geschäftsführung eine Botschaft formulieren.', aktion: 'Go oder No-Go für die nächste Welle. Druck ist jetzt verlockend.', ergebnis: 'Frage: „Woran habt ihr Go oder No-Go festgemacht?“ Gab es eine Messlatte?' },
    { lage: 'Frage an die Abteilungsrollen: „Was hat sich für euch seit Woche 1 verändert?“ Achte auf die Veränderungskurve.', aktion: 'Letzte Chance für späte Live-Schaltungen. Wer erst in Woche 10 live geht, schafft die Zahl kaum noch.', ergebnis: 'Vergleich: Welche Abteilung nutzt wirklich, wo ist es Scheinnutzung?' },
    { lage: 'Einfrieren: „Woran merkt man in einem halben Jahr, dass Lotse bleibt?“ Sammelt drei Verankerungen.', aktion: 'Altsysteme abschalten ist jetzt die große Entscheidung der Geschäftsführung.', ergebnis: 'Danach folgt die Auflösung mit allen verdeckten Hürden.' }
  ];

  /* ------------------------------------------------------------- Spielzustand */
  function newGame(code) {
    const d = {};
    ALL.forEach(id => { const b = DEPTS[id].b; d[id] = { users: 0, live: 0, mod: 0, b: { W: b[0], K: b[1], O: b[2], D: b[3] } }; });
    return {
      v: 1, code, phase: 'lobby', round: 0, step: '', players: {}, order: [], d, T: 45, Q: 55, budget: START_BUDGET, ds: 1,
      f: { zusage: false, rechte: false, regeln: false, dsfa: false, bv: false, bvSafe: false, rollback: false, poki: false, migr: false, zeit: false, alt: false, keyUsers: 0, hyper: false, druck: false, capMinus: 0, budgetPlus: false, volunteer: {}, overrun: {}, feature: 0, panne: false },
      used: {}, choices: {}, log: [], ins: [], ev: null, hist: [], res: null, seq: 0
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
    const r = getRole(p.role); if (!r) return [];
    if (r.team === 'change') return ['CT', p.role].concat(p.extra);
    return r.lead ? ['DEPT', 'LEAD'] : ['DEPT'];
  }
  function recount(S) {
    const ps = S.order.map(id => S.players[id]);
    const ct = ps.filter(p => getRole(p.role) && getRole(p.role).team === 'change' && p.role !== 'BR');
    const dp = ps.filter(p => getRole(p.role) && getRole(p.role).team === 'dept');
    S.ds = Math.min(1, 5 / Math.max(1, dp.length));
    const slots = clamp(Math.ceil(4 / Math.max(1, ct.length)), 1, 3);
    ps.forEach(p => { p.slots = (ct.indexOf(p) >= 0) ? slots : 1; p.acts = actsFor(S, p); });
  }
  function assignRoles(S) {
    S.order.forEach((pid, i) => { const p = S.players[pid]; p.role = i < ROLE_ORDER.length ? ROLE_ORDER[i] : 'X_' + EXTRA_DEPTS[(i - ROLE_ORDER.length) % EXTRA_DEPTS.length] + '_' + (i - ROLE_ORDER.length); p.extra = []; p.ready = false; });
    const taken = S.order.map(pid => S.players[pid].role);
    const ct = S.order.map(pid => S.players[pid]).filter(p => getRole(p.role).team === 'change' && p.role !== 'BR');
    MERGE.filter(r => taken.indexOf(r) < 0).forEach((r, i) => { if (ct.length) ct[i % ct.length].extra.push(r); });
    recount(S);
  }
  function assignLate(S, pid) {
    const taken = S.order.map(id => S.players[id].role);
    let role = ROLE_ORDER.find(r => ROLES[r].team === 'dept' && taken.indexOf(r) < 0);
    if (!role) { let i = 0; while (taken.indexOf('X_' + EXTRA_DEPTS[i % EXTRA_DEPTS.length] + '_' + i) >= 0) i++; role = 'X_' + EXTRA_DEPTS[i % EXTRA_DEPTS.length] + '_' + i; }
    S.players[pid].role = role; recount(S);
  }
  function log(S, txt, cls) { S.log.push({ r: S.round, t: txt, c: cls || '' }); if (S.log.length > 80) S.log.shift(); }

  function startGame(S) { assignRoles(S); S.phase = 'brief'; }
  function startRound(S) {
    S.round++; S.phase = 'play'; S.step = 'lage'; S.choices = {}; S.res = null;
    S.f.hyper = false; S.f.druck = false; S.f.capMinus = 0;
    ALL.forEach(id => { S.d[id].mod = 0; });
    S.ev = EV[S.round](S);
    log(S, RN[S.round].w + ' · ' + S.ev.titel, 'ev');
  }
  function available(S, p) {
    return Object.keys(A).filter(id => { const a = A[id]; if (p.acts.indexOf(a.r) < 0) return false; if (a.min && S.round < a.min) return false; if (a.once && S.used[id + ':']) return false; return true; });
  }
  function setChoice(S, pid, ch) {
    const p = S.players[pid]; if (!p || S.phase !== 'play' || S.step !== 'aktion') return;
    const av = available(S, p);
    const picks = (ch.picks || []).filter(x => x && av.indexOf(x.a) >= 0 && (!A[x.a].tg || DEPTS[x.t])).slice(0, p.slots);
    const c = { picks, done: true };
    if (ch.haltung) c.haltung = clamp(ch.haltung | 0, 1, 5);
    if (p.acts.indexOf('CL') >= 0 && S.round >= 3) c.live = (ch.live || []).filter(id => OPS.indexOf(id) >= 0 && !S.d[id].live);
    S.choices[pid] = c;
  }
  function target(S, id) {
    const d = S.d[id], n = DEPTS[id].n;
    const r = 1 - (WMAX * maxB(d) + (1 - WMAX) * avgB(d)) / 100;
    const qf = 0.55 + 0.45 * S.Q / 100;
    let t = n * Math.min(1, r * qf * POT) * (S.f.alt ? 1 : 0.82);
    if (S.f.druck) t += 0.15 * n;
    return clamp(Math.round(t + d.mod), 0, n);
  }

  function resolveRound(S) {
    const R = S.round, before = total(S), lines = [];
    const say = (t, c) => { lines.push({ t, c: c || '' }); log(S, t, c); };
    const prio = { BR: 0, GF: 1, DSB: 2, IT: 3, PO: 4, HR: 5, CL: 6, CT: 7, LEAD: 8, DEPT: 9 };
    const picks = [];
    S.order.forEach(pid => { const c = S.choices[pid], p = S.players[pid]; if (!c) return; if (c.haltung) p.halt[R - 1] = c.haltung; c.picks.forEach(x => picks.push({ pid, a: x.a, t: x.t })); });
    picks.sort((x, y) => prio[A[x.a].r] - prio[A[y.a].r]);
    const stop = picks.some(x => x.a === 'br_stop');
    const quiet = {};
    picks.forEach(x => {
      const a = A[x.a], p = S.players[x.pid], role = getRole(p.role);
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
    if (quiet.d_test) say(quiet.d_test + ' Mitarbeitende probieren Lotse ernsthaft aus.', 'dept');
    if (quiet.d_schatten) say(quiet.d_schatten + ' Mitarbeitende führen ihre Schattenliste weiter.', 'dept');
    if (quiet.d_helfen) say(quiet.d_helfen + ' Mitarbeitende helfen ihren Kolleg:innen.', 'dept');

    // Betriebsvereinbarung: ohne Betriebsrat in der Runde unterschreibt er, sobald Sicherungen vorliegen
    const hasBR = S.order.some(pid => S.players[pid].role === 'BR');
    if (!S.f.bv && !hasBR && (S.f.rechte || S.f.regeln || S.f.zusage)) say(signBV(S, true), 'act');
    if (!S.f.bv) OPS.forEach(id => { S.d[id].b.D = Math.max(S.d[id].b.D, 35); });

    // Live-Schaltungen
    let fresh = [];
    const clPid = S.order.find(pid => S.players[pid].acts.indexOf('CL') >= 0);
    const want = clPid && S.choices[clPid] && S.choices[clPid].live || [];
    if (R >= 3 && want.length) {
      if (stop) say('Geplante Live-Schaltung (' + want.map(dn).join(', ') + ') wurde durch den Einspruch gestoppt.', 'bad');
      else {
        if (!live(S).length) { if (S.f.dsfa) S.f.dsfaBeforeLive = true; else if (S.f.dsfaBeforeLive !== true) S.f.dsfaBeforeLive = false; if (S.f.rollback) S.f.rbBeforeLive = true; else S.f.rbBeforeLive = false; }
        want.forEach(id => { S.d[id].live = R; if (maxB(S.d[id]) > 70) S.f.overrun[id] = true; });
        if (!S.d.ST.live) S.d.ST.live = R;
        fresh = want.slice();
        say('Live geschaltet: ' + want.map(dn).join(', ') + '.', 'live');
        const ov = want.filter(id => S.f.overrun[id] && S.d[id].live === R);
        if (ov.length) say('Überrollt: ' + ov.map(dn).join(', ') + ' ging live, obwohl dort eine Hürde über 70 lag.', 'bad');
      }
    }

    // Drift
    const drift = Math.round((50 - S.T) * 0.12);
    adj(S, OPS, 'O', drift); adj(S, ALL, 'W', -3);
    if (S.Q < 50 && liveOps(S).length) { adj(S, liveOps(S), 'O', 5); adj(S, liveOps(S), 'K', 3); say('Das System hakt im Alltag. In den Live-Abteilungen wachsen Frust und Unsicherheit.', 'bad'); }

    // Support-Kapazität
    const cap = 14 + 8 * S.f.keyUsers + (S.f.hyper ? 20 : 0) - S.f.capMinus;
    const older = liveOps(S).filter(id => fresh.indexOf(id) < 0 && S.d[id].b.K > 50);
    const load = fresh.reduce((s, id) => s + DEPTS[id].n, 0) + older.reduce((s, id) => s + 0.3 * DEPTS[id].n, 0);
    const over = Math.round(load - cap);
    if (over > 0 && (fresh.length || older.length)) {
      adj(S, fresh.length ? fresh : older, 'K', Math.min(22, Math.round(over * 0.8)));
      adj(S, fresh.length ? fresh : older, 'O', Math.min(10, Math.round(over * 0.3)));
      T(S, -Math.min(10, Math.round(over / 3)));
      say('Der Support ist überlastet (Bedarf ' + Math.round(load) + ', Kapazität ' + cap + '). Fragen bleiben liegen, das Nicht-Können steigt.', 'bad');
    }

    // Nutzung
    const by = {};
    ALL.forEach(id => {
      const d = S.d[id]; const u0 = d.users;
      if (d.live) { const tg = target(S, id); if (tg > d.users) d.users += Math.ceil((tg - d.users) * 0.65); else d.users -= Math.ceil((d.users - tg) * 0.5); d.users = clamp(d.users, 0, DEPTS[id].n); }
      by[id] = { u: d.users, d: d.users - u0 };
    });
    if (S.f.druck) say('Nach der Pflicht-Ansage steigen die Logins. Wie viel davon echte Nutzung ist, zeigt die nächste Runde.', 'bad');
    S.T = clamp(S.T, 0, 100);
    const now = total(S);
    const dp = S.order.map(pid => S.players[pid]).filter(p => p.halt[R - 1]);
    const halt = dp.length ? dp.reduce((s, p) => s + p.halt[R - 1], 0) / dp.length : null;
    S.hist.push({ r: R, users: now, T: S.T, Q: S.Q, budget: S.budget, by: ALL.reduce((o, id) => (o[id] = S.d[id].users, o), {}), halt });
    S.res = { r: R, users: now, delta: now - before, lines, by };
    S.step = 'ergebnis';
    log(S, 'Stand nach ' + RN[R].w + ': ' + now + ' von 70 nutzen Lotse.', 'sum');
  }

  function outcome(S) {
    const u = total(S);
    if (u >= GOAL && S.T >= 50) return { k: 'win', titel: 'Kurs gehalten', text: u + ' von 70 nutzen Lotse, und das Vertrauen im Haus trägt. Der Wandel ist angekommen.' };
    if (u >= GOAL) return { k: 'mid', titel: 'Ziel erreicht, aber auf dünnem Eis', text: u + ' von 70 nutzen Lotse. Das Vertrauen liegt aber nur bei ' + S.T + '. Ein Teil davon ist erzwungene Nutzung: Ohne Nacharbeit rutscht sie zurück.' };
    if (u >= 46) return { k: 'mid', titel: 'Knapp verfehlt', text: u + ' von 70 nutzen Lotse. Für 80 % fehlten ' + (GOAL - u) + ' Personen. In der Auflösung seht ihr, welche Hürde stehen geblieben ist.' };
    return { k: 'lose', titel: 'Auf Grund gelaufen', text: 'Nur ' + u + ' von 70 nutzen Lotse. Die Technik war da, die Menschen wurden nicht mitgenommen.' };
  }
  function goals(S, pid) { const p = S.players[pid], r = p && getRole(p.role); if (!r) return []; return r.ziele.map(z => ({ t: z.t, ok: !!z.f(S) })); }

  // Persönliche Anweisung je Runde
  function brief(S, pid) {
    const p = S.players[pid], r = p && getRole(p.role); if (!r || !S.round) return null;
    if (r.team === 'dept') {
      const d = S.d[r.dept], v = d.b[r.bar];
      let st, tx, h;
      if (v >= 60) { st = 'Ablehnend'; h = '1–2'; tx = 'Dein Anliegen ist nicht gelöst. Bleib skeptisch und zeig das auch. Nenne dein Problem nicht beim Namen, sondern rede in typischen Sätzen deiner Rolle.'; }
      else if (v >= 35) { st = 'Abwartend'; h = '2–3'; tx = 'Es bewegt sich etwas, aber es reicht dir noch nicht. Frag nach, fordere Konkretes, lass dich noch nicht ganz gewinnen.'; }
      else { st = 'Offen'; h = '4–5'; tx = 'Dein Anliegen wurde weitgehend gelöst. Du darfst dich überzeugen lassen, es ausprobieren und Gutes weitererzählen.'; }
      const andere = BK.filter(k => k !== r.bar && d.b[k] >= 60).map(k => BN[k]);
      return { stufe: st, haltung: h, text: tx, wert: v, bar: r.bar, extra: andere.length ? 'In deiner Abteilung ist außerdem hoch: ' + andere.join(', ') + '.' : '', live: d.live ? 'Deine Abteilung ist live.' : (S.round >= 3 ? 'Deine Abteilung ist noch nicht live.' : '') };
    }
    const hint = [null,
      'Hör zu, bevor du handelst. Frag die Abteilungen im Gespräch, was sie bewegt. Niemand nennt dir die Ursache direkt.',
      'Jetzt ist die Zeit für das Warum, für Regeln und Zusagen. Stimmt euch im Change-Team ab, wer was übernimmt. Das Budget ist knapp.',
      'Der MVP ist bereit. Entscheidet gemeinsam: Wer geht zuerst live? Eine Abteilung mit hohen Hürden live zu schalten, heißt sie zu überrollen.',
      'Nach der KI-Panne schaut jeder auf euch. Go oder No-Go für die nächste Welle? Passt jede Maßnahme zur Ursache?',
      'Alle Abteilungen, die jetzt nicht live gehen, schaffen bis Woche 12 kaum noch die Nutzung. Reicht der Support?',
      'Verankern: Altsysteme, Zielvereinbarungen, sichtbare Erfolge. Was jetzt nicht gesichert ist, rutscht zurück.'][S.round];
    return { text: hint };
  }

  return { BK, BN, BHELP, GOAL, TOTAL, ROUNDS, DEPTS, ALL, OPS, ROLES, ROLE_ORDER, A, RN, MOD, QUOTES, getRole, newGame, addPlayer, removePlayer, startGame, startRound, available, setChoice, resolveRound, outcome, goals, brief, total, target, maxB, topB, level, live, recount };
});
