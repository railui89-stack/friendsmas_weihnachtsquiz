# 🎄 Weihnachtsquiz – Kahoot-Stil für den Fernseher

- **Fernseher** (`index.html`): zeigt Fragen, Timer und Rangliste und verwaltet das Spiel.
- **Moderator-Handy** (`moderator.html`): Fernbedienung mit „Weiter“-Button, Lösungen, Rangliste und Spieler entfernen.
- **Gäste-Handys** (`play.html`): antworten über vier Farbfelder.

## So funktioniert die Verbindung
GitHub Pages liefert nur die Dateien aus. Alle Geräte schicken ihre Nachrichten über einen kostenlosen öffentlichen Weiterleitungsdienst (MQTT über WebSocket). Primär ist das broker.emqx.io, als automatischer Ersatz dient broker.hivemq.com. Die Nachrichten (Namen, Antworten, Punkte) sind **Ende-zu-Ende verschlüsselt (AES-GCM, 128 Bit)**. Der Schlüssel steckt im QR-Code hinter dem `#` und wird nie an einen Server geschickt. Der Weiterleitungsdienst sieht nur unlesbaren Datensalat.

Deshalb gilt: Mitspielen geht **nur per QR-Code**. Gäste können WLAN oder mobile Daten nutzen.

## Dateien
| Datei | Zweck |
|---|---|
| `questions.js` | **Die Fragen. Diese Datei bearbeiten.** |
| `common.js` | Einstellungen, u. a. **Moderator-PIN** (Standard `2412`, bitte ändern) |
| `net.js` | Verschlüsselte Übertragung, Liste der Weiterleitungsdienste |
| `index.html` + `host.js` | Fernseher |
| `moderator.html` + `moderator.js` | Moderator-Handy |
| `play.html` + `player.js` | Gäste-Handys |
| `vendor/` | Mitgelieferte Bibliotheken (Paho MQTT, QR-Code) |

## Auf GitHub Pages veröffentlichen
1. Auf github.com ein Repository anlegen, z. B. `weihnachtsquiz` (Public; bei kostenlosen Accounts braucht Pages ein öffentliches Repo).
2. „Add file → Upload files“ → **alle Dateien und den Ordner `vendor`** per Drag & Drop hochladen → „Commit changes“.
3. Settings → Pages → Source: „Deploy from a branch“, Branch `main`, Ordner `/ (root)` → Save.
4. Nach ca. 1 Minute ist das Quiz erreichbar unter `https://<dein-name>.github.io/weihnachtsquiz/`

Hinweis: In einem öffentlichen Repo kann jeder die Fragen und die PIN lesen. Für eine private Feier reicht das. Verrate den Gästen den Link zum Repo einfach nicht.

## Am Abend
1. Am Fernseher `https://<dein-name>.github.io/weihnachtsquiz/` öffnen.
2. Mit der Fernbedienung einmal **„🔊 Ton & Vollbild an“** anklicken. Ohne diesen Klick darf der Browser keinen Ton abspielen.
3. Mit deinem Handy den **kleinen QR-Code unten links** scannen und die PIN eingeben. Die PIN wird gespeichert.
4. Die Gäste scannen den **großen QR-Code** und geben ihren Namen ein.
5. Ab jetzt steuerst du alles vom Handy: Frage → Antworten schließen → Zwischenstand → … → Siegerehrung.
6. **„Neue Runde“**: Die Spieler bleiben verbunden, die Punkte gehen auf 0.

**Punkte:** Für eine richtige Antwort gibt es 500 bis 1000 Punkte. Wer schneller antwortet, bekommt mehr.

**Wenn etwas schiefgeht**
- Handys (Gäste und Moderator) melden sich alle 4 Sekunden beim Fernseher. Nach Sperrbildschirm, App-Wechsel oder Neuladen sind sie automatisch wieder dabei, die Punkte bleiben erhalten. Wer neu lädt, tritt mit demselben Namen wieder bei.
- Der Fernseher-Browser lädt neu: Raum, Schlüssel und Punkte bleiben erhalten, es geht mit der nächsten Frage weiter. Die QR-Codes bleiben gültig. Danach einmal „Ton & Vollbild an“ klicken.
- Ohne Moderator-Handy erscheint am Fernseher ein „Weiter“-Button für die Fernbedienung.
- Ganz neuer Raum (neue QR-Codes): im Fernseher-Browser die Website-Daten löschen.

## Diagnose
Hängst du `?debug=1` an die Adresse (`…/weihnachtsquiz/?debug=1`), blenden Fernseher und Handys ein Protokoll ein. Fehler stehen am Fernseher zusätzlich oben in einer Statuszeile.

## Vorher testen (wichtig!)
Mach ein bis zwei Tage vorher einen kompletten Probedurchlauf mit Fernseher, deinem Handy und einem zweiten Handy.
- Am Fernseher den Bildschirmschoner bzw. „Auto-Aus“ deaktivieren.
- Die Weiterleitungsdienste sind kostenlos und ohne Garantie. Fällt der erste aus, wird automatisch der zweite genutzt.

## Fragen bearbeiten
In `questions.js` (auf GitHub direkt im Browser: Datei öffnen → Stift-Symbol):
```js
{
  question: "Deine Frage?",
  answers: ["Antwort A", "Antwort B", "Antwort C", "Antwort D"],  // 2–4 Antworten
  correct: 1,        // Index der richtigen Antwort, ab 0 gezählt → hier "Antwort B"
  time: 20,          // optional, Sekunden
  info: "Fun Fact",  // optional, wird nach der Auflösung gezeigt
  image: "bilder/foto.jpg"  // optional, Bild ins Repo hochladen
},
```
Ideal für eine private Feier: Fragen über die Gäste („Wer von uns war schon mal in Australien?“) oder Familienfotos („Wer ist das Baby?“).
