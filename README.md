# Wandel-Simulation LIVE

Gemeinsame Simulation für Live-Sessions, Workshops und Storytelling: Wie bringt man Menschen dazu, eine Veränderung mitzutragen? Jede Person übernimmt auf dem eigenen Gerät eine Rolle. Ein 3D-Lagebild (Babylon.js) zeigt, wer schon über die Brücke gegangen ist.

Hinter jedem Widerstand steckt eine von vier Ursachen: Nicht-Wissen, Nicht-Können, Nicht-Wollen oder Nicht-Dürfen. Die Ursachen liegen im Nebel. Eine Maßnahme wirkt nur, wenn sie zur Ursache passt.

## Szenarien

| | Szenario | Worum es geht |
|---|---|---|
| ⚓ | **Operation Kurswechsel** | Ein KI-CRM für 70 Mitarbeitende der Hafenstern Gebäudetechnik GmbH. Das ursprüngliche Spiel, unverändert. |
| 🧺 | **Korbi kommt** | Ein Tafel-Verein mit 64 Ehrenamtlichen führt einen KI-Helfer ein, der offline auf alten Laptops läuft. Themen: KI-Richtlinie im Verein, Green AI, Lebensmittelrettung, Ehrenamt. |
| 🌡️ | **Hitzenetz Lindenau** | Eine Kleinstadt ohne Klimamanager baut mit Vereinen, Pflege und Praxen ein Hitzeschutz-Netz für allein lebende Senioren. Themen: Klimaanpassung, Leichte Sprache, Datenschutz, Ehrenamt. |

Jedes Szenario erzählt eine doppelte Geschichte nach der Storytelling-Formel (Mensch, Nebel, KI als Werkzeug, Mensch entscheidet, Wirkung, Werkzeug für alle). Neue Szenarien: siehe [scenarios/README.md](scenarios/README.md).

## Drei Arten, es zu nutzen

**Live mit einer Gruppe**
1. Startseite öffnen, Szenario wählen, „Neue Lobby eröffnen“, Bildschirm teilen.
2. Teilnehmende öffnen den Link (oder geben den Code ein) und tragen einen Namen ein.
3. „Rollen verteilen“: Jede Person bekommt eine Rollenkarte mit eigenem Auftrag.
4. Sechs Runden, jeweils Lage (Gespräch in den Rollen), Aktion (verdeckte Entscheidung), Ergebnis.
5. Auflösung mit allen verdeckten Hürden, Verlauf, Veränderungskurve, „Werkzeug für alle“ und Rückblick-Fragen.

Dauer: etwa 60 bis 90 Minuten. Sinnvoll ab 4 Personen, ideal mit 8 bis 24, technisch bis 60.

**Bühne für den Beamer:** In der Moderation „Link für Beamer (nur 3D)“ kopieren. Diese Seite zeigt nur das 3D-Lagebild in voller Größe mit Fortschritt und folgt der Lobby automatisch.

**Erzählmodus ohne Gruppe:** Auf der Startseite „Der gute Weg“ oder „Der Weg mit Druck“. Simulierte Rollen spielen die Geschichte Schritt für Schritt oder automatisch durch. Gut für Präsentationen bei NGOs, Förderern oder im Unterricht. Direktlink: `?demo=tafel&weg=klug` (oder `weg=druck`).

## Das 3D-Lagebild

- Jede Gruppe ist eine Insel, in der Mitte steht das Neue (Leuchtturm, Halle oder Baum, je nach Szenario).
- Figuren, die mitmachen, gehen über die Brücke zur Mitte und leuchten.
- Nebel zeigt spürbaren Widerstand. Konkrete Hürden erscheinen erst, wenn das Team sie herausgefunden hat: Geröll für Nicht-Können, Dornen für Nicht-Wollen, eine Schranke für Nicht-Dürfen. In der verdeckten Sicht der Moderation und in der Auflösung ist alles sichtbar.
- Der Himmel zeigt das Vertrauen (Sturm bis Sonne), das Licht der Mitte die Qualität.
- Eine Brücke in Rot heißt: Die Gruppe wurde überrollt.
- Inseln antippen zeigt Details, Pfeiltasten wechseln zwischen Inseln.

Alles ist prozedural erzeugt, es gibt keine Modelle oder Texturen. Babylon.js wird beim ersten Öffnen von jsDelivr geladen (Ersatz: cdn.babylonjs.com). Ohne WebGL oder ohne Internet läuft das Spiel normal weiter, nur ohne 3D. Auf Handys ist das Lagebild aufklappbar und läuft in geringerer Auflösung. Qualität erzwingen: `&q=hoch`, `&q=mittel` oder `&q=niedrig`.

## Gut zu wissen

- Die Moderation steuert das Spiel. Ihr Browser-Tab muss offen bleiben. Nach einem Neuladen geht es am selben Stand weiter.
- Teilnehmende können neu laden oder das Gerät wechseln (gleicher Browser), ihre Rolle bleibt erhalten. Wer später kommt, bekommt eine Rolle in einer Gruppe.
- Die Lobby läuft über öffentliche MQTT-Dienste (EMQX, HiveMQ, Mosquitto, automatisch der erste erreichbare). Dafür ist kein Konto nötig. Die Daten sind nicht geschützt: nur Vornamen oder Spitznamen verwenden.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Startseite, Moderation, Teilnehmende, Bühne, Erzählmodus |
| `engine.js` | Szenarioneutrale Spielmechanik (läuft auch in Node) |
| `scenarios/*.js` | Die Szenarien |
| `world3d.js` | Das 3D-Lagebild mit Babylon.js |
| `bot.js` | Simulierte Rollen für Erzählmodus und Tests |
| `tests/` | Vollständigkeit, Balance, Regression, Browser-Test mit mehreren Teilnehmenden |

## Tests

```
node tests/validate.js                 # alle Szenarien vollständig, kein Absturz bei 1 bis 40 Personen
node tests/balance.js                  # klug gewinnt, Zufall und Druck nicht
node tests/regression.js <alte-engine.js>   # Kurswechsel verhält sich wie in der alten Engine
python3 tests/e2e/multiplayer.py http://localhost:8000 tafel 7 /tmp/bilder   # ganze Partie im Browser
```
