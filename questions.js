// =====================================================================
//  FRAGEN BEARBEITEN
//  - question: Fragetext
//  - answers:  2 bis 4 Antworten (Reihenfolge = Farbe: rot, blau, gelb, grün)
//  - correct:  Index der richtigen Antwort, gezählt ab 0 (0 = erste Antwort)
//  - time:     (optional) Sekunden für diese Frage, sonst defaultTime
//  - info:     (optional) Fun Fact, der nach der Auflösung angezeigt wird
//  - image:    (optional) Bild-URL oder Dateiname im Repo, z. B. "bilder/baum.jpg"
//
//  leaderboardAfter: nach welchen Fragen der Zwischenstand kommt (Fragenummer ab 1).
//  Weglassen = automatisch zur Halbzeit.
// =====================================================================
var QUIZ = {
  title: "Das große Friendsmas-Quiz",          // ohne Emojis (Schrift mit Farbverlauf)
  subtitle: "🎄 X-Mas Special Edition ❄️",
  defaultTime: 20,
  leaderboardAfter: [10],
  questions: [
    {
      question: "In welcher Stadt hat Johann Hinrich Wichern 1839 den ersten Adventskranz aufgehängt?",
      answers: ["Berlin", "Hamburg", "München", "Nürnberg"],
      correct: 1,
      info: "Im „Rauhen Haus“ in Hamburg – mit 24 Kerzen auf einem Wagenrad."
    },
    {
      question: "Welcher Weihnachtsklassiker hieß ursprünglich „One Horse Open Sleigh“?",
      answers: ["Jingle Bells", "Last Christmas", "Rudolph, the Red-Nosed Reindeer", "Feliz Navidad"],
      correct: 0,
      info: "1857 veröffentlicht. Oft heißt es, er sei für Thanksgiving geschrieben worden – Belege gibt es dafür aber keine."
    },
    {
      question: "In welchem Jahr kam „Kevin – Allein zu Haus“ in die Kinos?",
      answers: ["1987", "1990", "1993", "1995"],
      correct: 1
    },
    {
      question: "Wer reist in den Niederlanden und Belgien Mitte November mit dem Schiff an?",
      answers: ["Väterchen Frost", "Jultomten", "Père Noël", "Sinterklaas"],
      correct: 3,
      info: "Sinterklaas gilt als Vorbild für die moderne Santa-Claus-Figur."
    },
    {
      question: "Was essen viele Familien in Japan traditionell an Weihnachten?",
      answers: ["Sushi-Platte", "Ramen", "Gans", "Frittiertes Hähnchen von KFC"],
      correct: 3,
      info: "Eine Werbekampagne von 1974 hat daraus eine echte Tradition gemacht."
    },
    {
      question: "In welchem Jahr erschien „Last Christmas“ von Wham!?",
      answers: ["1982", "1984", "1986", "1988"],
      correct: 1,
      info: "Im Dezember 1984 – Platz 1 in Großbritannien verhinderte damals „Do They Know It’s Christmas?“."
    },
    {
      question: "Welcher angeblich deutsche Weihnachtsbrauch ist in den USA beliebt – in Deutschland aber kaum bekannt?",
      answers: ["Eine getrocknete Feige im Baum verstecken", "Einen silbernen Fingerhut im Baum verstecken",
                "Eine Walnuss mit Wunschzettel im Baum verstecken", "Eine Gurke aus Glas im Baum verstecken"],
      correct: 3,
      time: 25,
      info: "Wer die „Christmas Pickle“ zuerst findet, bekommt ein Extra-Geschenk. In einer Umfrage kannten 91 % der Deutschen den Brauch nicht."
    },
    {
      question: "Wer schrieb 1843 „A Christmas Carol“ (Eine Weihnachtsgeschichte)?",
      answers: ["Mark Twain", "Charles Dickens", "Oscar Wilde", "Robert Louis Stevenson"],
      correct: 1,
      info: "Im Dezember 1843 erschienen – die Geschichte hat die moderne Weihnachtsstimmung stark geprägt."
    },
    {
      question: "Wie heißt der berühmte Weihnachtsmarkt in Nürnberg?",
      answers: ["Nikolausmarkt", "Christkindlesmarkt", "Lichtermarkt", "Engelsmarkt"],
      correct: 1
    },
    {
      question: "Wie viel verdient Mariah Carey jährlich an „All I Want for Christmas Is You“?",
      answers: ["500.000 $", "3 Millionen $", "7 Millionen $", "Nichts – sie besitzt keine Rechte am Song"],
      correct: 1,
      info: "Das ist eine Schätzung, die Angaben schwanken je nach Quelle."
    },
    // ---------------- Zwischenstand ----------------
    {
      question: "Was war beim frühen Stollen in der Adventszeit lange tabu?",
      answers: ["Butter", "Mehl", "Hefe", "Zimt"],
      correct: 0,
      info: "Advent war Fastenzeit. Erst der päpstliche „Butterbrief“ erlaubte im späten 15. Jahrhundert Butter im Stollen."
    },
    {
      question: "Wie heißen die beiden Einbrecher in „Kevin – Allein zu Haus“?",
      answers: ["Harvey und Murray", "Joe und Hank", "Marv und Harry", "Marc und Henry"],
      correct: 2
    },
    {
      question: "Welcher US-Bundesstaat erklärte Weihnachten als letzter zum gesetzlichen Feiertag – erst 1907?",
      answers: ["Texas", "Alaska", "Oklahoma", "Hawaii"],
      correct: 2,
      info: "Im selben Jahr, in dem Oklahoma überhaupt erst Bundesstaat wurde."
    },
    {
      question: "Wann wurde die erste kommerzielle Weihnachtskarte verschickt?",
      answers: ["1743", "1843", "1903", "1923"],
      correct: 1,
      info: "Der Brite Henry Cole ließ sie 1843 drucken."
    },
    {
      question: "Wie oft kommt „Feliz Navidad“ in José Felicianos Superhit vor?",
      answers: ["8-mal", "15-mal", "21-mal", "32-mal"],
      correct: 2
    },
    {
      question: "Wie hoch war der größte jemals geschmückte Weihnachtsbaum (Seattle, 1950)?",
      answers: ["Etwa 38 Meter", "Etwa 47 Meter", "Etwa 67 Meter", "Etwa 82 Meter"],
      correct: 2,
      info: "Eine riesige Douglasie im Northgate Shopping Center in Seattle."
    },
    {
      question: "Womit reibt Clark Griswold in „Schöne Bescherung“ seinen Alu-Schlitten für extra Speed ein?",
      answers: ["Bratenfett", "WD-40", "Nährstofffreier Getreidelack", "Kalorienfreies Küchen-Gleitmittel auf Silikonbasis"],
      correct: 3,
      time: 25,
      info: "Den nährstofffreien Getreidelack hat Clark übrigens in seinem Job entwickelt."
    },
    {
      question: "Welcher Name gehört NICHT zu den klassischen Rentieren des Weihnachtsmanns?",
      answers: ["Comet", "Blitzen", "Twinkle", "Vixen"],
      correct: 2
    },
    {
      question: "Wie hoch ist der Weihnachtsbaum vor dem Rockefeller Center in New York ungefähr?",
      answers: ["7 Meter", "13 Meter", "23 Meter", "57 Meter"],
      correct: 2,
      info: "Jedes Jahr kommt ein anderer Baum – meist zwischen 20 und 30 Metern hoch."
    },
    {
      question: "Welches Weihnachtslied ist die meistverkaufte Single aller Zeiten?",
      answers: ["All I Want for Christmas Is You (Mariah Carey)", "Last Christmas (Wham!)",
                "White Christmas (Bing Crosby)", "Stille Nacht"],
      correct: 2,
      time: 25,
      info: "Bing Crosbys Aufnahme von 1942 – geschätzt rund 50 Millionen verkaufte Singles."
    }
  ]
};
