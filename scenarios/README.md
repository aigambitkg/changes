# Ein neues Szenario schreiben

Jedes Szenario ist eine einzelne Datei in diesem Ordner. Die Spielmechanik in `engine.js` bleibt immer gleich, das Szenario liefert nur Inhalt: Organisation, Gruppen, Rollen, Maßnahmen, Ereignisse, Texte und die Farben der 3D-Welt.

Am schnellsten geht es, wenn du `tafel.js` oder `hitzenetz.js` kopierst und umschreibst.

## In drei Schritten

1. Datei kopieren, zum Beispiel `scenarios/repaircafe.js`, und `id` ändern (nur Kleinbuchstaben, eindeutig).
2. In `index.html` eine Zeile ergänzen: `<script src="scenarios/repaircafe.js"></script>`.
3. In `scenarios/index.json` den Dateinamen ergänzen und prüfen:

```
node tests/validate.js     # Ist alles vollständig? Stürzt etwas ab?
node tests/balance.js repaircafe   # Ist das Szenario gewinnbar, aber nicht geschenkt?
```

Danach erscheint das Szenario auf der Startseite und im Erzählmodus.

## Die Storytelling-Formel

Jedes Szenario erzählt eine doppelte Geschichte: das Nachhaltigkeitsthema und wie Mensch und KI es gemeinsam angehen. Das steht im Block `STORY` und wird vor dem Spiel und in der Auflösung gezeigt.

| Baustein | Frage |
|---|---|
| `mensch` | Wer steht vor dem Problem? |
| `nebel` | Was ist unklar oder überfordernd? |
| `ki` | Was übernimmt die KI? |
| `entscheidet` | Was bleibt beim Menschen? |
| `wirkung` | Was ist danach anders? |
| `werkzeug` | Was kann jeder jetzt selbst tun? |

Die Heldin ist nie die KI, sondern immer die Person, die mit ihr etwas Gutes erreicht.

## Die wichtigsten Felder

| Feld | Bedeutung |
|---|---|
| `DEPTS` | Die Gruppen. `n` = Anzahl Menschen, `b` = Starthürden `[Wissen, Können, Wollen, Dürfen]` von 0 bis 100. Eine Gruppe ist der Stab (`STAB`), sie startet automatisch mit. |
| `QUOTES` | Je Gruppe ein typischer Satz pro Hürde. Erscheint als O-Ton in den Erkenntnissen. |
| `ROLES` | Rollen. `team: 'change'` gehört zum Team, das einführt, `team: 'dept'` zu einer Gruppe (mit `bar` = verdecktes Hauptproblem, `lead: 1` für Leitungen). |
| `ROLE_ORDER` | Reihenfolge der Vergabe. Wer später kommt oder über die Liste hinausgeht, wird Mitglied einer Gruppe aus `EXTRA_DEPTS`. |
| `MERGE` | Team-Rollen, die bei wenigen Personen anderen Team-Mitgliedern zusätzlich zugeteilt werden. |
| `NEUTRAL` | Rollen, die kein Budget nutzen (zum Beispiel Betriebsrat, Seniorenbeirat). |
| `A` | Maßnahmen. `r` = wer sie wählen darf (Rollen-Schlüssel, `CT` für alle im Team, `DEPT`, `LEAD`), `c` = Kosten, `tg: 1` braucht eine Zielgruppe, `min` = früheste Runde, `once: 1` nur einmal, `fx` = Wirkung. |
| `RN`, `EV`, `MOD`, `HINTS` | Je Runde: Name, Ereignis (darf vom Zustand abhängen), Moderationshinweis, Auftrag für das Team. Index 0 bleibt leer. |
| `LIVE_ROLE`, `LIVE_FROM` | Wer ab welcher Runde Gruppen starten lässt. |
| `STOP_ACTION` | Maßnahme, die einen Start in dieser Runde stoppt. |
| `hooks` | Feinheiten der Mechanik: Unterstützungskapazität (`cap`), Formalien (`afterActions`), Wirkung von Druck (`targetMod`) usw. |
| `TXT` | Alle Wörter, die in der Oberfläche vorkommen (Produktname, „Gruppe“ oder „Abteilung“, „gestartet“ oder „live“ …). |
| `FLAGS` | Welche Rahmenbedingungen in der Karte „Rahmen und Regeln“ angezeigt werden. |
| `WORLD` | 3D-Ort: `palette` (Himmel, Land, Boden, Akzent), `mitte` (Name und Kleidung des Projektbüros) und `orte` je Gruppe: `typ` (`buero`, `halle`, `laden`, `pavillon`, `haeuser`, `rathaus`, `sport`), `kleid` (Farbe der Arbeitskleidung), `props` (`vans`, `autos`, `paletten`, `tische`, `schreibtische`). |

Hilfsfunktionen für `fx` kommen aus der Engine: `adj(S, gruppen, hürde, wert)` verändert Hürden, `T(S, wert)` das Vertrauen, `Qd(S, wert)` die Qualität, `insight(S, gruppe, voll)` erzeugt eine Erkenntnis.

## Faustregeln für eine gute Balance

- Jede Gruppe hat eine klare größte Hürde, und es gibt mindestens eine Maßnahme, die genau dazu passt.
- Starthürden über 70 bedeuten: Wer diese Gruppe sofort startet, überrollt sie.
- Druck (`*_druck`) soll kurz helfen und am Ende nie zu einem echten Sieg führen.
- `tests/balance.js` meldet, wenn kluges Spiel zu selten oder Zufall bzw. Druck zu oft gewinnt.
- Die Ideen für weitere Szenarien stehen im Dokument „Mensch + KI für Nachhaltigkeit – 50 Themen für 2027“: Jeder Story-Hook dort ist ein möglicher Einstieg.
