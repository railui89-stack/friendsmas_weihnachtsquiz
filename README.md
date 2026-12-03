# 🎄 Weihnachtsquiz – Kahoot-Stil für den Fernseher

- **Fernseher** (`index.html`): zeigt Fragen, Timer und Rangliste und verwaltet das Spiel.
- **Moderator-Handy** (`moderator.html`): Fernbedienung mit „Weiter“-Button, Lösungen, Rangliste und Spieler entfernen.
- **Gäste-Handys** (`play.html`): antworten über vier Farbfelder.

Es gibt keinen eigenen Server. GitHub Pages liefert nur die Dateien aus. Ein kostenloser Vermittlungsdienst (PeerJS) bringt die Geräte zusammen. Danach laufen die Daten direkt über euer WLAN (WebRTC).

## Dateien
| Datei | Zweck |
|---|---|
| `questions.js` | **Die Fragen. Diese Datei bearbeiten.** |
| `common.js` | Einstellungen, u. a. **Moderator-PIN** (Standard `2412`, bitte ändern) |
| `index.html` + `host.js` | Fernseher |
| `moderator.html` + `moderator.js` | Moderator-Handy |
| `play.html` + `player.js` | Gäste-Handys |
| `vendor/` | Mitgelieferte Bibliotheken (PeerJS, angepasst für ältere Fernseher-Browser; QR-Code) |

## Auf GitHub Pages veröffentlichen
1. Auf github.com ein neues Repository anlegen, z. B. `weihnachtsquiz` (Public; bei kostenlosen Accounts braucht Pages ein öffentliches Repo).
2. „Add file → Upload files“ → **alle Dateien und den Ordner `vendor`** hochladen → „Commit changes“.
3. Settings → Pages → Source: „Deploy from a branch“, Branch `main`, Ordner `/ (root)` → Save.
4. Nach ca. 1 Minute ist das Quiz erreichbar unter `https://<dein-name>.github.io/weihnachtsquiz/`

Hinweis: In einem öffentlichen Repo kann jeder die Fragen, Antworten und die PIN lesen. Für eine private Feier reicht das. Verrate den Gästen den Link zum Repo einfach nicht.

## Am Abend
1. Fernseher ins WLAN, im Browser `https://<dein-name>.github.io/weihnachtsquiz/` öffnen.
2. Mit der Fernbedienung einmal **„🔊 Ton & Vollbild an“** anklicken. Ohne diesen Klick darf der Browser keinen Ton abspielen.
3. Mit deinem Handy den **kleinen QR-Code unten links** („Moderation“) scannen und die PIN eingeben. Die PIN wird gespeichert. Danach verschwindet der kleine QR-Code, und der Fernseher zeigt „Moderator-Handy verbunden“.
4. Die Gäste scannen den **großen QR-Code** und geben ihren Namen ein.
5. Ab jetzt steuerst du alles vom Handy: Frage → Antworten schließen → Zwischenstand → … → Siegerehrung.
   Auf deinem Handy siehst du bei jeder Frage die richtige Antwort, wer schon geantwortet hat und die Rangliste.
6. Nach der Siegerehrung startest du mit **„Neue Runde“** eine weitere Runde. Die Spieler bleiben verbunden, die Punkte gehen auf 0.

**Punkte:** Für eine richtige Antwort gibt es 500 bis 1000 Punkte. Wer schneller antwortet, bekommt mehr.

**Wenn etwas schiefgeht**
- Dein Moderator-Handy geht in den Ruhemodus: Das Spiel läuft auf dem Fernseher weiter. Beim Entsperren verbindet sich die Fernbedienung automatisch neu.
- Ein Gäste-Handy verliert die Verbindung oder lädt neu: Es verbindet sich automatisch neu, oder der Gast tritt mit demselben Namen wieder bei. Die Punkte bleiben erhalten.
- Der Fernseher-Browser lädt neu: Raum-Code und Punkte bleiben erhalten, es geht mit der nächsten Frage weiter. Ein bis zwei Minuten lang kann „Raum noch belegt“ erscheinen, das ist normal. Danach musst du einmal „Ton & Vollbild an“ klicken.
- Ohne Moderator-Handy erscheint am Fernseher ein „Weiter“-Button, den du mit der Fernbedienung bedienen kannst.

## Vorher testen (wichtig!)
Mach ein bis zwei Tage vorher einen kompletten Probedurchlauf mit Fernseher, deinem Handy und einem zweiten Handy. Läuft der Browser am Fernseher nicht, erscheint oben eine rote bzw. graue Statuszeile mit dem Fehler. Mach davon ein Foto.

Tipps für den Abend:
- Alle Geräte im selben WLAN. Über Mobilfunk klappt es meistens, aber nicht garantiert.
- Am Fernseher den Bildschirmschoner bzw. das automatische Abschalten deaktivieren (Einstellungen → Allgemein → Systemmanager bzw. Eco-Lösung → Auto-Aus).
- Der Vermittlungsdienst 0.peerjs.com ist kostenlos und ohne Garantie. Er wird nur zum Verbinden gebraucht.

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
