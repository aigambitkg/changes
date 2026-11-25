# Operation Kurswechsel LIVE

Gemeinsame Change-Simulation für Live-Sessions: Einführung des KI-CRM „Lotse“ bei der Hafenstern Gebäudetechnik GmbH (70 Mitarbeitende, Ziel 80 % Nutzung in zwölf Wochen).

## Auf GitHub Pages veröffentlichen

1. Auf github.com ein neues öffentliches Repository anlegen, zum Beispiel `kurswechsel-live`.
2. „Add file → Upload files“ wählen und die drei Dateien `index.html`, `engine.js` und `mqtt.min.js` hochladen (alle in die oberste Ebene).
3. Im Repository: Settings → Pages → Source „Deploy from a branch“, Branch `main`, Ordner `/ (root)`, speichern.
4. Nach etwa einer Minute ist die App unter `https://DEIN-NAME.github.io/kurswechsel-live/` erreichbar.

## Ablauf in der Session

1. Seite öffnen, „Neue Lobby eröffnen“ klicken, Bildschirm teilen.
2. Teilnehmende öffnen den angezeigten Link (oder geben den Code auf der Startseite ein) und tragen einen Namen ein.
3. „Rollen verteilen“: Jede Person bekommt auf dem eigenen Gerät eine Rollenkarte mit eigenem Auftrag.
4. Sechs Runden, jeweils Lage (Gespräch in den Rollen), Aktion (verdeckte Entscheidung in der App), Ergebnis.
5. Auflösung mit allen verdeckten Hürden, Nutzungsverlauf, Veränderungskurve und Rückblick-Fragen.

Dauer: etwa 60 bis 90 Minuten. Sinnvoll ab 4 Personen, ideal mit 8 bis 24, technisch bis 60.

## Gut zu wissen

- Die Moderation steuert das Spiel. Ihr Browser-Tab muss offen bleiben. Nach einem Neuladen geht es am selben Stand weiter.
- Teilnehmende können neu laden oder das Gerät wechseln (gleicher Browser), ihre Rolle bleibt erhalten.
- Wer später kommt, erhält eine Mitarbeitenden-Rolle.
- Die Lobby läuft über öffentliche MQTT-Dienste (EMQX, HiveMQ, Mosquitto, automatisch der erste erreichbare). Dafür ist kein Konto nötig. Die Daten sind nicht geschützt: nur Vornamen oder Spitznamen verwenden.
- Eigener Dienst: An den Link `&broker=wss://dein-server:port/mqtt` anhängen.
