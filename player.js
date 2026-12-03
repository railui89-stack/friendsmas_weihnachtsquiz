"use strict";
// Handy-Ansicht: verbindet sich per WebRTC (PeerJS) direkt mit dem Moderations-Laptop.
const $ = s => document.querySelector(s);

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

let room = (new URLSearchParams(location.search).get("room") || "").toUpperCase().replace(/[^A-Z]/g, "");
let myName = lsGet("xmasquiz-name") || "";
let pid = "";
let peer = null, conn = null;
let joined = false, failed = false, connecting = false;
let lastReason = "";
let retryTimer = null, qTimer = null, curQ = null, wakeLock = null;

function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id)); }
function banner(on) { $("#banner").hidden = !on; }
function vib(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
function showError(msg) {
  failed = true; connecting = false; clearTimeout(retryTimer); banner(false);
  $("#err-text").textContent = msg; show("p-error");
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
    const to = setTimeout(() => {
      if (c === conn && !c.open) { lastReason = "Zeitüberschreitung, ICE: " + iceState(c); dbg(lastReason); connecting = false; try { c.close(); } catch (e) {} lost(); }
    }, 12000);
    c.on("open", () => { clearTimeout(to); connecting = false; lastReason = ""; dbg("Verbindung offen"); c.send({ t: "join", pid, name: myName }); });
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
    if (err.type === "peer-unavailable" && !joined) {
      showError(`Raum „${room}“ nicht gefunden. Stimmt der Code und läuft das Quiz auf dem Fernseher?`);
    } else if (err.type === "browser-incompatible") {
      showError("Dieser Browser wird leider nicht unterstützt. Bitte Chrome oder Safari verwenden.");
    } else {
      try { p.destroy(); } catch (e) {}
      lost();
    }
  });
}

function lost() {
  if (failed) return;
  if (!joined) { showError("Verbindung fehlgeschlagen (" + (lastReason || "unbekannt") + "). Bitte prüfe das WLAN und versuche es noch einmal."); return; }
  banner(true);
  clearTimeout(retryTimer);
  retryTimer = setTimeout(connect, 2000);
}

// ---------- Nachrichten vom Moderator ----------
function onMsg(d) {
  if (!d || typeof d !== "object") return;
  switch (d.t) {
    case "welcome":
      joined = true; banner(false);
      myName = d.name;
      $("#me").textContent = d.name; $("#myscore").textContent = d.score;
      $("#p-head").hidden = false;
      break;
    case "lobby": show("p-wait"); break;
    case "pre":
      curQ = null;
      $("#pre-num").textContent = `Frage ${d.i + 1} von ${d.total}`;
      show("p-pre"); vib(40);
      break;
    case "question": renderQuestion(d); break;
    case "answered": curQ = null; if (!$("#p-answered").classList.contains("active")) { $("#chosen").innerHTML = "✔"; $("#chosen").style.background = ""; show("p-answered"); } break;
    case "result": renderResult(d); break;
    case "final": renderFinal(d); break;
    case "kicked":
      joined = false;
      showError("Du wurdest vom Moderator aus dem Spiel genommen.");
      try { conn && conn.close(); } catch (e) {}
      break;
  }
}

function renderQuestion(d) {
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
  if (!b || !curQ || !conn || !conn.open) return;
  const k = Number(b.dataset.k);
  conn.send({ t: "answer", i: curQ.i, a: k });
  curQ = null; clearInterval(qTimer); vib(30);
  $("#chosen").textContent = SHAPES[k];
  $("#chosen").style.background = COLORS[k];
  show("p-answered");
});

function renderResult(d) {
  curQ = null; clearInterval(qTimer);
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
  curQ = null;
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
  room = $("#room").value.toUpperCase().replace(/[^A-Z]/g, "");
  myName = $("#name").value.trim().slice(0, 16);
  if (room.length !== 4 || !myName) return;
  lsSet("xmasquiz-name", myName);
  // Gleicher Raum + gleicher Name = gleicher Spieler (Punkte bleiben beim Neuladen erhalten)
  const key = "xmasquiz-pid-" + room + "-" + myName.toLowerCase();
  pid = lsGet(key);
  if (!pid) { pid = Math.random().toString(36).slice(2) + Date.now().toString(36); lsSet(key, pid); }
  history.replaceState(null, "", "?room=" + room + (DEBUG ? "&debug=1" : ""));
  failed = false; joined = false;
  show("p-connecting");
  keepAwake();
  connect();
});

$("#err-back").addEventListener("click", () => { failed = false; show("p-join"); });

$("#room").addEventListener("input", e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ""); });

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  keepAwake();
  if (joined && !failed && (!conn || !conn.open)) { connecting = false; connect(); }
});

(function init() {
  $("#room").value = room;
  $("#name").value = myName;
  if (room) $("#name").focus();
  startSnow($("#snow"), 40);
})();
