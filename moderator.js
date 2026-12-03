"use strict";
// Moderator-Fernbedienung: steuert den Fernseher (index.html), zeigt Lösungen und Rangliste.
const $ = s => document.querySelector(s);
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

let room = (new URLSearchParams(location.search).get("room") || "").toUpperCase().replace(/[^A-Z]/g, "");
let pin = lsGet("xmasquiz-modpin") || "";
let peer = null, conn = null, authed = false, failed = false, connecting = false;
let lastReason = "";
let retryTimer = null, timerInt = null, state = null, wakeLock = null;

const PHASE = { lobby: "Lobby – Gäste treten bei", pre: "Frage wird angezeigt …", question: "Frage läuft",
                reveal: "Auflösung", board: "Zwischenstand", final: "Siegerehrung" };

function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id)); }
function banner(on) { $("#banner").hidden = !on; }
function loginError(msg) {
  failed = true; connecting = false; authed = false; clearTimeout(retryTimer); banner(false);
  $("#login-err").textContent = msg; show("m-login");
}
async function keepAwake() {
  try { if ("wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); } } catch (e) {}
}

// ---------- Verbindung ----------
function connect() {
  if (connecting || failed) return;
  connecting = true; clearTimeout(retryTimer);
  const go = () => {
    if (conn) { const old = conn; conn = null; try { old.close(); } catch (e) {} }
    const c = peer.connect(PEER_PREFIX + room, { reliable: true });
    conn = c;
    const to = setTimeout(() => { if (c === conn && !c.open) { lastReason = "Zeitüberschreitung, ICE: " + iceState(c); dbg(lastReason); connecting = false; try { c.close(); } catch (e) {} lost(); } }, 12000);
    c.on("open", () => { clearTimeout(to); connecting = false; lastReason = ""; dbg("Verbindung offen"); c.send({ t: "mod", pin }); });
    c.on("data", onMsg);
    c.on("close", () => { clearTimeout(to); if (c === conn) { lastReason = lastReason || "Verbindung geschlossen, ICE: " + iceState(c); conn = null; connecting = false; lost(); } });
    c.on("error", err => { clearTimeout(to); if (c === conn) { lastReason = "Verbindungsfehler " + (err && err.type || "") + ", ICE: " + iceState(c); dbg(lastReason); conn = null; connecting = false; lost(); } });
  };
  if (peer && !peer.destroyed && peer.open) return go();
  if (peer) { try { peer.destroy(); } catch (e) {} }
  const p = new Peer(peerOpts());
  peer = p;
  p.on("open", () => { if (p === peer) go(); });
  p.on("disconnected", () => { if (p === peer && !p.destroyed) setTimeout(() => !p.destroyed && p.reconnect(), 1000); });
  p.on("error", err => {
    if (p !== peer) return;
    lastReason = "Peer-Fehler: " + err.type; dbg(lastReason + " " + (err.message || ""));
    connecting = false;
    if (err.type === "peer-unavailable" && !authed) loginError(`Raum „${room}“ nicht gefunden. Ist das Quiz am Fernseher geöffnet?`);
    else { try { p.destroy(); } catch (e) {} lost(); }
  });
}
function lost() {
  if (failed) return;
  if (!authed) { loginError("Verbindung fehlgeschlagen (" + (lastReason || "unbekannt") + "). Bitte WLAN prüfen und erneut versuchen."); return; }
  banner(true);
  clearTimeout(retryTimer);
  retryTimer = setTimeout(connect, 2000);
}
function cmd(c, extra) { if (conn && conn.open) conn.send(Object.assign({ t: "cmd", c }, extra || {})); }

// ---------- Nachrichten vom Fernseher ----------
function onMsg(d) {
  if (!d || typeof d !== "object") return;
  if (d.t === "modok") { authed = true; banner(false); lsSet("xmasquiz-modpin", pin); show("m-main"); }
  else if (d.t === "modbad") { loginError("Falsche PIN."); try { conn.close(); } catch (e) {} }
  else if (d.t === "mstate") { state = d; render(); }
}

function render() {
  const s = state;
  $("#m-room").textContent = s.room;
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

  // Fortschritt während der Frage
  $("#m-progress").hidden = s.phase !== "question";
  clearInterval(timerInt);
  if (s.phase === "question") {
    $("#m-answered").textContent = `${s.answered} von ${s.online} haben geantwortet`;
    const end = Date.now() + s.remaining * 1000;
    const upd = () => { $("#m-timer").textContent = "⏱ " + Math.max(0, Math.ceil((end - Date.now()) / 1000)) + " s"; };
    upd(); timerInt = setInterval(upd, 250);
  }

  // Weiter-Button
  const nb = $("#m-next");
  nb.disabled = !s.nextLabel;
  nb.textContent = s.nextLabel || (s.phase === "pre" ? "Frage wird angezeigt …" : s.phase === "final" ? "Quiz beendet 🎉" : "…");

  // Rangliste
  $("#m-players").innerHTML = s.players.length ? s.players.map(p =>
    `<button class="m-pl ${p.online ? "" : "off"}" data-pid="${esc(p.pid)}" data-name="${esc(p.name)}">` +
    `<span class="m-rk">${p.rank}.</span><span class="m-nm">${p.online ? "🟢" : "⚪"} ${esc(p.name)}` +
    `${p.answered ? " ✅" : ""}</span><span class="m-sc">${p.score}</span></button>`).join("")
    : `<p class="muted">Noch niemand beigetreten.</p>`;
}

// ---------- Bedienung ----------
$("#m-next").addEventListener("click", () => { if (navigator.vibrate) navigator.vibrate(20); cmd("next"); });
$("#m-players").addEventListener("click", e => {
  const b = e.target.closest(".m-pl"); if (!b) return;
  if (confirm(`„${b.dataset.name}“ aus dem Spiel entfernen?`)) cmd("kick", { pid: b.dataset.pid });
});
$("#m-reset").addEventListener("click", () => {
  if (confirm("Neue Runde starten? Alle Punkte werden auf 0 gesetzt, die Spieler bleiben.")) cmd("reset");
});
$("#login-form").addEventListener("submit", e => {
  e.preventDefault();
  room = $("#room").value.toUpperCase().replace(/[^A-Z]/g, "");
  pin = $("#pin").value.trim();
  if (room.length !== 4 || !pin) return;
  history.replaceState(null, "", "?room=" + room + (DEBUG ? "&debug=1" : ""));
  $("#login-err").textContent = "";
  failed = false; authed = false;
  keepAwake();
  connect();
});
$("#room").addEventListener("input", e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ""); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  keepAwake();
  if (authed && !failed && (!conn || !conn.open)) { connecting = false; connect(); }
});

(function init() {
  $("#room").value = room;
  $("#pin").value = pin;
  // Raum aus dem QR-Code + gespeicherte PIN → direkt verbinden
  if (room && pin) { $("#login-form").requestSubmit ? $("#login-form").requestSubmit() : connect(); }
})();
