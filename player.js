"use strict";
// Handy-Ansicht der Gäste: schickt verschlüsselte Nachrichten über den Weiterleitungsdienst an den Fernseher.
const $ = s => document.querySelector(s);
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const H = readHash();
const room = (H.r || "").replace(/[^A-Za-z0-9_-]/g, "");
const key = H.k || "";
let myName = lsGet("xmasquiz-name") || "";
let pid = "", chan = null;
let joined = false, stopped = false, fresh = true;
let lastAck = 0, helloTimer = null, qTimer = null, curQ = null, pending = null, wakeLock = null;

function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id)); }
function banner(on) { $("#banner").hidden = !on; }
function vib(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
function showError(msg, back) {
  stopped = true; clearInterval(helloTimer); banner(false);
  $("#err-text").textContent = msg;
  $("#err-back").hidden = !back;
  show("p-error");
}
async function keepAwake() {
  try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) {}
}

// ---------- Verbindung ----------
function start() {
  chan = new Channel(room, key, pid, "c/" + pid, onMsg, (state, info) => {
    dbg("Verbindung: " + state + " " + (info || ""));
    if (state === "connected") hello();
    if (state === "error") showError("Fehler: " + info, false);
  });
  helloTimer = setInterval(tick, HELLO_MS);
}
function hello() {
  if (stopped || !chan) return;
  chan.send("h", { t: "hello", name: myName, fresh });
  if (pending) chan.send("h", { t: "answer", i: pending.i, a: pending.a }); // falls die Antwort verloren ging
}
function tick() {
  if (stopped) return;
  hello();
  const silent = Date.now() - lastAck > 12000;
  if (joined) banner(silent);
  else if (silent && Date.now() - startedAt > 12000) {
    $("#conn-text").textContent = "Der Fernseher antwortet nicht. Läuft das Quiz dort? Ich versuche es weiter …";
  }
}
let startedAt = 0;

// ---------- Nachrichten vom Fernseher ----------
function onMsg(d) {
  if (stopped) return;
  lastAck = Date.now();
  if (joined) banner(false);
  switch (d.t) {
    case "ack": break;
    case "welcome":
      joined = true; fresh = false;
      myName = d.name;
      $("#me").textContent = d.name; $("#myscore").textContent = d.score;
      $("#p-head").hidden = false;
      break;
    case "lobby": pending = null; show("p-wait"); break;
    case "pre":
      curQ = null; pending = null;
      $("#pre-num").textContent = `Frage ${d.i + 1} von ${d.total}`;
      show("p-pre"); vib(40);
      break;
    case "question": renderQuestion(d); break;
    case "answered":
      pending = null; curQ = null;
      if (!$("#p-answered").classList.contains("active")) { $("#chosen").textContent = "✔"; $("#chosen").style.background = ""; show("p-answered"); }
      break;
    case "result": renderResult(d); break;
    case "final": renderFinal(d); break;
    case "kicked":
      joined = false;
      try { chan.send("h", { t: "bye" }); } catch (e) {}
      showError("Du wurdest vom Moderator aus dem Spiel genommen.", true);
      break;
  }
}

function renderQuestion(d) {
  if (pending && pending.i === d.i) return;   // Antwort schon unterwegs
  curQ = d;
  $("#p-qnum").textContent = `Frage ${d.i + 1} / ${d.total}`;
  $("#p-answers").className = "p-answers n" + d.answers.length;
  $("#p-answers").innerHTML = d.answers.map((a, k) =>
    `<button class="pans c${k}" data-k="${k}"><span class="shape">${SHAPES[k]}</span><span class="ptext">${esc(a)}</span></button>`).join("");
  const rem = d.remaining == null ? d.time : d.remaining;
  const end = Date.now() + rem * 1000;
  clearInterval(qTimer);
  const upd = () => {
    const left = Math.max(0, (end - Date.now()) / 1000);
    $("#p-tbar").style.width = (left / d.time * 100) + "%";
    if (left <= 0) clearInterval(qTimer);
  };
  upd(); qTimer = setInterval(upd, 100);
  show("p-question");
}

$("#p-answers").addEventListener("click", e => {
  const b = e.target.closest(".pans");
  if (!b || !curQ || !chan) return;
  const k = Number(b.dataset.k);
  pending = { i: curQ.i, a: k };
  chan.send("h", { t: "answer", i: curQ.i, a: k });
  curQ = null; clearInterval(qTimer); vib(30);
  $("#chosen").textContent = SHAPES[k];
  $("#chosen").style.background = COLORS[k];
  show("p-answered");
});

function renderResult(d) {
  curQ = null; pending = null; clearInterval(qTimer);
  $("#myscore").textContent = d.score;
  const el = $("#p-result");
  el.classList.remove("ok", "bad");
  if (!d.answered) {
    el.classList.add("bad");
    $("#r-emoji").textContent = "⏰"; $("#r-title").textContent = "Zu langsam!"; $("#r-points").textContent = "";
  } else if (d.ok) {
    el.classList.add("ok");
    $("#r-emoji").textContent = "🎉"; $("#r-title").textContent = "Richtig!"; $("#r-points").textContent = "+" + d.points;
    vib([60, 40, 60]);
  } else {
    el.classList.add("bad");
    $("#r-emoji").textContent = "❄️"; $("#r-title").textContent = "Leider falsch"; $("#r-points").textContent = "";
    vib(200);
  }
  $("#r-streak").textContent = d.streak >= 2 ? `🔥 ${d.streak} richtig in Folge` : "";
  $("#r-rank").textContent = `Du bist auf Platz ${d.rank} von ${d.count}`;
  show("p-result");
}

function renderFinal(d) {
  curQ = null; pending = null;
  $("#myscore").textContent = d.score;
  const m = { 1: ["🏆", "Du hast gewonnen!"], 2: ["🥈", "Platz 2 – stark!"], 3: ["🥉", "Platz 3 – aufs Treppchen!"] }[d.rank];
  $("#f-emoji").textContent = m ? m[0] : "🎁";
  $("#f-title").textContent = m ? m[1] : `Platz ${d.rank} von ${d.count}`;
  $("#f-sub").textContent = `${d.score} Punkte · Frohe Weihnachten!`;
  show("p-final");
  if (d.rank <= 3) vib([100, 50, 100, 50, 300]);
}

// ---------- Beitreten ----------
$("#join-form").addEventListener("submit", e => {
  e.preventDefault();
  myName = $("#name").value.trim().slice(0, 16);
  if (!myName) return;
  lsSet("xmasquiz-name", myName);
  // Gleicher Raum + gleicher Name = gleicher Spieler (Punkte bleiben beim Neuladen erhalten)
  const k = "xmasquiz-pid-" + room + "-" + myName.toLowerCase();
  pid = lsGet(k);
  if (!pid) { pid = randId(9).replace(/[^A-Za-z0-9]/g, "x"); lsSet(k, pid); }
  stopped = false; joined = false; fresh = true; startedAt = Date.now();
  $("#conn-text").textContent = "Verbinde …";
  show("p-connecting");
  keepAwake();
  start();
});
$("#err-back").addEventListener("click", () => location.reload());

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") { keepAwake(); hello(); }
});
window.addEventListener("pagehide", () => { if (chan && joined) chan.send("h", { t: "bye" }); });

(function init() {
  startSnow($("#snow"), 40);
  if (!room || !key) { showError("Bitte scanne den QR-Code am Fernseher, um mitzuspielen.", false); return; }
  if (!cryptoAvailable()) { showError("Dein Browser unterstützt keine Verschlüsselung. Bitte Chrome oder Safari verwenden.", false); return; }
  $("#name").value = myName;
})();
