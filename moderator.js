"use strict";
// Moderator-Fernbedienung: steuert den Fernseher (index.html), zeigt Lösungen und Rangliste.
const $ = s => document.querySelector(s);
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const H = readHash();
const room = (H.r || "").replace(/[^A-Za-z0-9_-]/g, "");
const key = H.k || "";
let pin = lsGet("xmasquiz-modpin") || "";
let myId = lsGet("xmasquiz-modid-" + room);
if (!myId) { myId = "m" + randId(9).replace(/[^A-Za-z0-9]/g, "x"); lsSet("xmasquiz-modid-" + room, myId); }

let chan = null, authed = false, fresh = true, stopped = false;
let lastAck = 0, startedAt = 0, helloTimer = null, timerInt = null, state = null, wakeLock = null;

const PHASE = { lobby: "Lobby – Gäste treten bei", pre: "Frage wird angezeigt …", question: "Frage läuft",
                reveal: "Auflösung", board: "Zwischenstand", final: "Siegerehrung" };

function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id)); }
function banner(on) { $("#banner").hidden = !on; }
function loginError(msg) {
  stopped = true; authed = false; clearInterval(helloTimer); banner(false);
  $("#login-err").textContent = msg; show("m-login");
}
async function keepAwake() {
  try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) {}
}

// ---------- Verbindung ----------
function start() {
  stopped = false; authed = false; fresh = true; startedAt = Date.now(); lastAck = 0;
  if (!chan) {
    chan = new Channel(room, key, myId, "c/" + myId, onMsg, (st, info) => {
      dbg("Verbindung: " + st + " " + (info || ""));
      if (st === "connected") hello();
      if (st === "error") loginError("Fehler: " + info);
    });
  } else hello();
  clearInterval(helloTimer);
  helloTimer = setInterval(tick, HELLO_MS);
}
function hello() { if (!stopped && chan) chan.send("h", { t: "mhello", pin, fresh }); }
function tick() {
  if (stopped) return;
  hello();
  const silent = Date.now() - lastAck > 12000;
  if (authed) banner(silent);
  else if (silent && Date.now() - startedAt > 12000) $("#login-err").textContent = "Der Fernseher antwortet nicht. Ist das Quiz dort geöffnet? Ich versuche es weiter …";
}
function cmd(c, extra) {
  if (!chan) return;
  chan.send("h", Object.assign({ t: "cmd", c, pin, cid: randId(6) }, extra || {}));
}

// ---------- Nachrichten vom Fernseher ----------
function onMsg(d) {
  if (stopped) return;
  lastAck = Date.now();
  if (authed) banner(false);
  if (d.t === "modok") { authed = true; fresh = false; $("#login-err").textContent = ""; lsSet("xmasquiz-modpin", pin); show("m-main"); }
  else if (d.t === "modbad") loginError("Falsche PIN.");
  else if (d.t === "mstate") { state = d; if (!authed) { authed = true; fresh = false; show("m-main"); } render(); }
}

function render() {
  const s = state;
  $("#m-online").textContent = `${s.online} von ${s.players.length} online`;
  let ph = PHASE[s.phase] || s.phase;
  if (s.q) ph = `Frage ${s.i + 1}/${s.total} · ${ph}`;
  else if (s.phase === "lobby" && s.nextIndex > 0 && s.nextIndex < s.total) ph = `Lobby – weiter bei Frage ${s.nextIndex + 1}`;
  $("#m-phase").textContent = ph;

  // Frage mit Lösung (nur hier sichtbar, nicht am Fernseher)
  $("#m-q").hidden = !s.q;
  if (s.q) {
    $("#m-qtext").textContent = s.q.question;
    $("#m-answers").innerHTML = s.q.answers.map((a, k) =>
      `<div class="m-ans c${k} ${k === s.q.correct ? "ok" : ""}"><span>${SHAPES[k]} ${esc(a)}</span>` +
      `<b>${k === s.q.correct ? "✔" : ""}${s.counts ? " " + s.counts[k] : ""}</b></div>`).join("");
    $("#m-info").textContent = s.q.info ? "💡 " + s.q.info : "";
  }

  $("#m-progress").hidden = s.phase !== "question";
  clearInterval(timerInt);
  if (s.phase === "question") {
    $("#m-answered").textContent = `${s.answered} von ${s.online} haben geantwortet`;
    const end = Date.now() + s.remaining * 1000;
    const upd = () => { $("#m-timer").textContent = "⏱ " + Math.max(0, Math.ceil((end - Date.now()) / 1000)) + " s"; };
    upd(); timerInt = setInterval(upd, 250);
  }

  const nb = $("#m-next");
  nb.disabled = !s.nextLabel;
  nb.textContent = s.nextLabel || (s.phase === "pre" ? "Frage wird angezeigt …" : s.phase === "final" ? "Quiz beendet 🎉" : "…");

  $("#m-players").innerHTML = s.players.length ? s.players.map(p =>
    `<button class="m-pl ${p.online ? "" : "off"}" data-pid="${esc(p.pid)}" data-name="${esc(p.name)}">` +
    `<span class="m-rk">${p.rank}.</span><span class="m-nm">${p.online ? "🟢" : "⚪"} ${esc(p.name)}` +
    `${p.answered ? " ✅" : ""}</span><span class="m-sc">${p.score}</span></button>`).join("")
    : `<p class="muted">Noch niemand beigetreten.</p>`;
}

// ---------- Bedienung ----------
$("#m-next").addEventListener("click", () => {
  if (navigator.vibrate) navigator.vibrate(20);
  $("#m-next").disabled = true;            // gegen Doppeltippen; der Fernseher schickt gleich den neuen Stand
  cmd("next");
  setTimeout(() => { if (state && state.nextLabel) $("#m-next").disabled = false; }, 2500);
});
$("#m-players").addEventListener("click", e => {
  const b = e.target.closest(".m-pl"); if (!b) return;
  if (confirm(`„${b.dataset.name}“ aus dem Spiel entfernen?`)) cmd("kick", { pid: b.dataset.pid });
});
$("#m-reset").addEventListener("click", () => {
  if (confirm("Neue Runde starten? Alle Punkte werden auf 0 gesetzt, die Spieler bleiben.")) cmd("reset");
});
$("#login-form").addEventListener("submit", e => {
  e.preventDefault();
  pin = $("#pin").value.trim();
  if (!pin) return;
  $("#login-err").textContent = "Verbinde …";
  keepAwake();
  start();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") { keepAwake(); hello(); }
});
window.addEventListener("pagehide", () => { if (chan && authed) chan.send("h", { t: "bye" }); });

(function init() {
  if (!room || !key) { $("#login-form").innerHTML = '<p class="m-err">Bitte den kleinen QR-Code „Moderation“ am Fernseher scannen.</p>'; return; }
  if (!cryptoAvailable()) { $("#login-err").textContent = "Dieser Browser unterstützt keine Verschlüsselung."; return; }
  $("#pin").value = pin;
  if (pin) { $("#login-err").textContent = "Verbinde …"; keepAwake(); start(); }   // gespeicherte PIN → direkt verbinden
})();
