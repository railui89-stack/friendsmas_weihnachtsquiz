// =====================================================================
//  FRAGEN BEARBEITEN
//  - question: Fragetext
//  - answers:  2 bis 4 Antworten (Reihenfolge = Farbe: rot, blau, gelb, grün)
//  - correct:  Index der richtigen Antwort, gezählt ab 0 (0 = erste Antwort)
//  - time:     (optional) Sekunden für diese Frage, sonst defaultTime
//  - info:     (optional) Fun Fact, der nach der Auflösung angezeigt wird
//  - image:    (optional) Bild-URL oder Dateiname im Repo, z. B. "bilder/baum.jpg"
// =====================================================================
const QUIZ = {
  title: "🎄 Das große Friendsmas-Weihnachtsquiz 🎄",
  defaultTime: 20,
  questions: [
    {
      question: "In welcher Stadt hat Johann Hinrich Wichern 1839 den ersten Adventskranz aufgehängt?",
      answers: ["Berlin", "Hamburg", "München", "Nürnberg"],
      correct: 1,
      info: "Im „Rauhen Haus“ in Hamburg – mit 24 Kerzen auf einem Wagenrad."
    },
    {
      question: "In welchem Land wurde „Stille Nacht, heilige Nacht“ 1818 zum ersten Mal gesungen?",
      answers: ["Deutschland", "Schweiz", "Österreich", "Italien"],
      correct: 2,
      info: "Uraufgeführt an Heiligabend 1818 in Oberndorf bei Salzburg."
    },
    {
      question: "Welches Land schenkt London jedes Jahr den Weihnachtsbaum auf dem Trafalgar Square?",
      answers: ["Norwegen", "Schweden", "Dänemark", "Kanada"],
      correct: 0,
      info: "Ein Dankeschön Norwegens für die Hilfe im Zweiten Weltkrieg – seit 1947."
    },
    {
      question: "In welchem Jahr kam „Kevin – Allein zu Haus“ in die Kinos?",
      answers: ["1987", "1990", "1993", "1995"],
      correct: 1
    },
    {
      question: "Was essen viele Familien in Japan traditionell an Weihnachten?",
      answers: ["Sushi-Platte", "Ramen", "Gans", "Frittiertes Hähnchen von KFC"],
      correct: 3,
      info: "Eine Werbekampagne von 1974 hat daraus eine echte Tradition gemacht."
    },
    {
      question: "Wie heißt der berühmte Weihnachtsmarkt in Nürnberg?",
      answers: ["Nikolausmarkt", "Christkindlesmarkt", "Lichtermarkt", "Engelsmarkt"],
      correct: 1
    },
    {
      question: "Wann wurde die erste kommerzielle Weihnachtskarte verschickt?",
      answers: ["1743", "1843", "1903", "1923"],
      correct: 1,
      info: "Der Brite Henry Cole ließ sie 1843 drucken."
    },
    {
      question: "Wie viele Geschenke gibt es im Lied „The Twelve Days of Christmas“ insgesamt?",
      answers: ["78", "144", "364", "365"],
      correct: 2,
      time: 25,
      info: "Jeden Tag werden alle bisherigen Geschenke wiederholt – das summiert sich auf 364."
    },
    {
      question: "Wahr oder falsch: „Jingle Bells“ wurde schon im Weltraum gespielt.",
      answers: ["Wahr", "Falsch"],
      correct: 0,
      time: 15,
      info: "1965 spielten die Astronauten von Gemini 6 es auf Mundharmonika und Glöckchen."
    },
    {
      question: "Welcher Name gehört NICHT zu den klassischen Rentieren des Weihnachtsmanns?",
      answers: ["Comet", "Blitzen", "Twinkle", "Vixen"],
      correct: 2
    }
  ]
};
