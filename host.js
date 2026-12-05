"use strict";
// Fernseher-Ansicht: zeigt das Spiel an UND verwaltet es (Fragen, Punkte, Rangliste).
// Gesteuert wird sie vom Moderator-Handy (moderator.html) – zur Not auch per Fernbedienung.
var $ = function (s) { return document.querySelector(s); };
var QS = QUIZ.questions;
var STORE = "xmasquiz-host-v2";
var PRE_SECONDS = 4;            // Frage wird erst allein gezeigt, dann kommen die Antworten
var FINAL_PHONE_DELAY = 4800;   // Handys erfahren ihren Platz erst nach der Podest-Show

var players = new Map();        // pid -> {pid, name, score, streak, lastSeen, rank, lastPoints, lastResult}
var mods = new Map();           // Moderator-Handys: id -> zuletzt gesehen
var chan = null, roomId = "", roomKey = "";
var phase = "lobby";            // lobby | pre | question | reveal | board | final
var qIndex = -1, nextIndex = 0;
var qStart = 0, qTime = 20, timerId = null, preTimer = null, lastBeep = null;
var answers = new Map();        // pid -> {a, ms}
var lastCounts = null;
var recentCmds = {};

// ---------- Fehler sichtbar machen (hilft beim Test am Fernseher) ----------
window.addEventListener("error", function (e) { setStatus("Fehler: " + (e.message || e)); });
window.addEventListener("unhandledrejection", function (e) { setStatus("Fehler: " + (e.reason && e.reason.message || e.reason)); });

// ---------- Speichern (übersteht ein Neuladen der Seite) ----------
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({
      room: roomId, key: roomKey, nextIndex: nextIndex,
      players: Array.from(players.values()).map(function (p) { return { pid: p.pid, name: p.name, score: p.score, streak: p.streak }; })
    }));
  } catch (e) {}
}
function load() { try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; } }

// ---------- Verbindung ----------
function setStatus(t) { $("#status").textContent = t || ""; }

function startChannel() {
  if (!cryptoAvailable()) { setStatus("Dieser Browser unterstützt keine Verschlüsselung (WebCrypto) – Seite bitte über https öffnen."); return; }
  chan = new Channel(roomId, roomKey, "host", "h", onData, function (state, info) {
    dbg("Verbindung: " + state + " " + (info || ""));
    if (state === "connected") setStatus("");
    else if (state === "connecting") setStatus("Verbinde mit " + info + " …");
    else if (state === "lost") setStatus("Verbindung unterbrochen – verbinde neu …");
    else if (state === "failed") setStatus("Keine Verbindung (" + info + ") – versuche es weiter …");
    else if (state === "error") setStatus("Fehler: " + info);
  });
  renderJoin();
}

function qrSvg(url) {
  var qr = qrcode(0, "M"); qr.addData(url); qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
}
function joinUrl(page) {
  // Raum und Schlüssel stehen hinter dem # – dieser Teil wird nie an einen Server geschickt.
  return new URL(page + (DEBUG ? "?debug=1" : ""), location.href).href.replace(/#.*$/, "") +
    "#r=" + roomId + "&k=" + roomKey;
}
function renderJoin() {
  try {
    $("#qr").innerHTML = qrSvg(joinUrl("play.html"));
    $("#mod-qr").innerHTML = qrSvg(joinUrl("moderator.html"));
  } catch (e) { $("#qr").textContent = "QR-Code konnte nicht erzeugt werden"; }
}

function send(p, msg) { if (chan && p) chan.send("c/" + p.pid, msg); }
function broadcast(fn) { players.forEach(function (p) { if (isOnline(p)) send(p, fn(p)); }); }
function isOnline(p) { return !!p.lastSeen && Date.now() - p.lastSeen < ONLINE_MS; }
function onlineCount() { var n = 0; players.forEach(function (p) { if (isOnline(p)) n++; }); return n; }

function uniqueName(name) {
  var taken = {};
  players.forEach(function (p) { taken[p.name.toLowerCase()] = 1; });
  if (!taken[name.toLowerCase()]) return name;
  for (var i = 2; ; i++) if (!taken[(name + " " + i).toLowerCase()]) return name + " " + i;
}

function onData(d) {
  if (!d || typeof d !== "object" || !d.f) return;
  var from = String(d.f).slice(0, 40);

  if (d.t === "mhello" || d.t === "cmd") {             // Moderator
    if (String(d.pin) !== String(MODERATOR_PIN)) { chan.send("c/" + from, { t: "modbad" }); return; }
    var wasOn = modIsOnline(from);
    mods.set(from, Date.now());
    if (d.t === "mhello") {
      chan.send("c/" + from, { t: "ack" });
      if (!wasOn || d.fresh) { chan.send("c/" + from, { t: "modok" }); updateModUi(); pushMod(); }
      return;
    }
    if (recentCmds[d.cid]) return;                     // Befehl nur einmal ausführen
    recentCmds[d.cid] = Date.now();
    unlockAudio();
    if (d.c === "next") next();
    else if (d.c === "kick") kick(d.pid);
    else if (d.c === "reset") resetGame();
    if (!wasOn) updateModUi();
    return;
  }

  if (d.t === "hello") {                               // Gast meldet sich (alle 4 Sekunden)
    var p = players.get(from);
    var wasOnline = p && isOnline(p);
    if (!p) {
      var name = uniqueName(String(d.name || "").trim().slice(0, 16) || "Gast");
      p = { pid: from, name: name, score: 0, streak: 0 };
      players.set(from, p);
    }
    p.lastSeen = Date.now();
    send(p, { t: "ack" });
    if (!wasOnline || d.fresh) {
      send(p, { t: "welcome", name: p.name, score: p.score });
      syncPlayer(p);
      renderPlayers(); save(); pushMod();
    }
  } else if (d.t === "answer") {
    var pl = players.get(from);
    if (!pl) return;
    pl.lastSeen = Date.now();
    if (phase !== "question" || d.i !== qIndex) return;
    if (answers.has(pl.pid)) { send(pl, { t: "answered" }); return; }
    var a = Number(d.a);
    if (!(a >= 0 && a < QS[qIndex].answers.length)) return;
    answers.set(pl.pid, { a: a, ms: Date.now() - qStart });
    send(pl, { t: "answered" });
    $("#answered-count").textContent = answers.size;
    beep(880, 0.05, 0, "sine", 0.06);
    pushMod();
    if (answers.size >= onlineCount()) setTimeout(endQuestion, 400);
  } else if (d.t === "bye") {
    var pb = players.get(from);
    if (pb) { pb.lastSeen = 0; renderPlayers(); pushMod(); }
    if (mods.has(from)) { mods.delete(from); updateModUi(); }
  }
}

// Regelmäßig prüfen, wer noch da ist
var lastOnlineSig = "";
setInterval(function () {
  var sig = "";
  players.forEach(function (p) { sig += isOnline(p) ? "1" : "0"; });
  sig += "|" + (modOnline() ? 1 : 0);
  if (sig !== lastOnlineSig) { lastOnlineSig = sig; renderPlayers(); updateModUi(); }
  var now = Date.now();
  for (var k in recentCmds) if (now - recentCmds[k] > 60000) delete recentCmds[k];
}, 2000);

// Bringt ein (wieder-)verbundenes Handy auf den aktuellen Stand.
function syncPlayer(p) {
  switch (phase) {
    case "lobby": send(p, { t: "lobby" }); break;
    case "pre": send(p, { t: "pre", i: qIndex, total: QS.length }); break;
    case "question": send(p, answers.has(p.pid) ? { t: "answered" } : questionMsg()); break;
    case "reveal": case "board": send(p, p.lastResult || { t: "lobby" }); break;
    case "final": ranked(); send(p, { t: "final", rank: p.rank, score: p.score, count: players.size }); break;
  }
}

// ---------- Moderator ----------
function modIsOnline(id) { var t = mods.get(id); return !!t && Date.now() - t < ONLINE_MS; }
function modOnline() { var on = false; mods.forEach(function (t, id) { if (modIsOnline(id)) on = true; }); return on; }

function pushMod() {
  if (!mods.size || !chan) return;
  var q = qIndex >= 0 && qIndex < QS.length ? QS[qIndex] : null;
  var list = ranked();
  var msg = {
    t: "mstate", phase: phase, nextLabel: nextLabel(),
    i: qIndex, total: QS.length, nextIndex: nextIndex,
    q: q && phase !== "lobby" && phase !== "final" ? { question: q.question, answers: q.answers, correct: q.correct, info: q.info || "" } : null,
    answered: answers.size, online: onlineCount(),
    remaining: phase === "question" ? Math.max(0, qTime - (Date.now() - qStart) / 1000) : null,
    time: qTime,
    counts: phase === "reveal" ? lastCounts : null,
    players: list.map(function (p) {
      return { pid: p.pid, name: p.name, score: p.score, rank: p.rank, online: isOnline(p),
               answered: phase === "question" ? answers.has(p.pid) : null };
    })
  };
  mods.forEach(function (t, id) { if (modIsOnline(id)) chan.send("c/" + id, JSON.parse(JSON.stringify(msg))); });
}

function updateModUi() {
  $("#mod-card").classList.toggle("connected", modOnline());
  updateNext();
}

// ---------- Ablauf ----------
function show(id) {
  document.querySelectorAll(".screen").forEach(function (s) { s.classList.toggle("active", s.id === id); });
}

// Zwischenstand nur nach bestimmten Fragen (QUIZ.leaderboardAfter, sonst zur Halbzeit)
function boardAfter(i) {
  var list = QUIZ.leaderboardAfter || [Math.ceil(QS.length / 2)];
  return list.indexOf(i + 1) >= 0;
}

function nextLabel() {
  switch (phase) {
    case "lobby":
      if (!QS.length) return null;
      if (nextIndex >= QS.length) return "Zur Siegerehrung ▶";
      return nextIndex > 0 ? "Weiter mit Frage " + (nextIndex + 1) + " ▶" : "Quiz starten ▶";
    case "question": return "Antworten schließen ▶";
    case "reveal":
      if (qIndex >= QS.length - 1) return "Zur Siegerehrung ▶";
      return boardAfter(qIndex) ? "Zwischenstand ▶" : "Frage " + (qIndex + 2) + " ▶";
    case "board": return "Frage " + (qIndex + 2) + " ▶";
    default: return null;
  }
}
// Der Weiter-Button am Fernseher ist nur sichtbar, solange kein Moderator-Handy verbunden ist.
function updateNext() {
  var l = nextLabel(), b = $("#next");
  b.hidden = !l || modOnline();
  if (l) b.textContent = l;
  $("#btn-reset").hidden = modOnline() || !(phase === "lobby" || phase === "final");
  pushMod();
}

function renderPlayers() {
  var list = Array.from(players.values());
  $("#player-count").textContent = list.length;
  $("#players").innerHTML = list.map(function (p) {
    return '<button class="chip ' + (isOnline(p) ? "" : "off") + '" data-pid="' + esc(p.pid) + '">' + esc(p.name) + "</button>";
  }).join("");
}

function showLobby() { phase = "lobby"; show("s-lobby"); renderPlayers(); updateNext(); }

function next() {
  unlockAudio();
  switch (phase) {
    case "lobby":
      if (!QS.length) return;
      if (nextIndex >= QS.length) showFinal(); else startPre(nextIndex);
      break;
    case "question": endQuestion(); break;
    case "reveal":
      if (qIndex >= QS.length - 1) showFinal();
      else if (boardAfter(qIndex)) showBoard();
      else startPre(qIndex + 1);
      break;
    case "board": startPre(qIndex + 1); break;
  }
}

function startPre(i) {
  qIndex = i; phase = "pre";
  $("#pre-num").textContent = "Frage " + (i + 1) + " von " + QS.length;
  $("#pre-q").textContent = QS[i].question;
  var bar = $(".pre-bar div");
  bar.style.animation = "none"; void bar.offsetWidth;
  bar.style.animation = "fill " + PRE_SECONDS + "s linear forwards";
  show("s-pre"); updateNext();
  broadcast(function () { return { t: "pre", i: i, total: QS.length }; });
  clearTimeout(preTimer);
  preTimer = setTimeout(function () { startQuestion(i); }, PRE_SECONDS * 1000);
}

function questionMsg() {
  return { t: "question", i: qIndex, total: QS.length, answers: QS[qIndex].answers, time: qTime,
           remaining: Math.max(0, qTime - (Date.now() - qStart) / 1000) };
}

function startQuestion(i) {
  phase = "question"; answers = new Map(); lastCounts = null;
  var q = QS[i];
  qTime = q.time || QUIZ.defaultTime || 20;
  $("#q-num").textContent = "Frage " + (i + 1) + " von " + QS.length;
  $("#q-text").textContent = q.question;
  $("#q-info").textContent = "";
  $("#q-media").innerHTML = q.image ? '<img src="' + esc(q.image) + '" alt="">' : '<div class="q-emoji">🎄</div>';
  $("#answers").className = "answers n" + q.answers.length;
  $("#answers").innerHTML = q.answers.map(function (a, k) {
    return '<div class="ans c' + k + '"><span class="shape">' + SHAPES[k] + '</span><span class="atext">' + esc(a) + "</span></div>";
  }).join("");
  $("#s-question").classList.remove("revealed");
  $("#timer").textContent = qTime; $("#timer").classList.remove("urgent");
  $("#answered-count").textContent = "0";
  qStart = Date.now(); lastBeep = null;
  show("s-question"); updateNext();
  broadcast(function () { return questionMsg(); });
  clearInterval(timerId);
  timerId = setInterval(tick, 100);
}

function tick() {
  var left = qTime - (Date.now() - qStart) / 1000;
  var s = Math.max(0, Math.ceil(left));
  $("#timer").textContent = s;
  $("#timer").classList.toggle("urgent", s <= 5);
  if (s <= 5 && s > 0 && s !== lastBeep) { lastBeep = s; beep(660, 0.08); }
  if (left <= 0) endQuestion();
}

function ranked() {
  var list = Array.from(players.values()).sort(function (a, b) { return b.score - a.score; });
  var r = 0, prev = null;
  list.forEach(function (p, idx) { if (p.score !== prev) { r = idx + 1; prev = p.score; } p.rank = r; });
  return list;
}

function endQuestion() {
  if (phase !== "question") return;
  clearInterval(timerId);
  phase = "reveal";
  var q = QS[qIndex];
  var counts = q.answers.map(function () { return 0; });
  players.forEach(function (p) {
    var ans = answers.get(p.pid), pts = 0;
    var ok = !!ans && ans.a === q.correct;
    if (ans) counts[ans.a]++;
    if (ok) {
      // Kahoot-Prinzip: 1000 Punkte bei sofortiger Antwort, 500 bei Zeitablauf
      pts = Math.round(1000 * (1 - Math.min(ans.ms / 1000, qTime) / qTime / 2));
      p.streak = (p.streak || 0) + 1;
    } else p.streak = 0;
    p.lastPoints = pts; p.score += pts;
    p._ok = ok; p._answered = !!ans;
  });
  lastCounts = counts;
  ranked();
  players.forEach(function (p) {
    p.lastResult = { t: "result", ok: p._ok, answered: p._answered, points: p.lastPoints,
                     score: p.score, rank: p.rank, count: players.size, streak: p.streak };
    send(p, p.lastResult);
  });
  nextIndex = qIndex + 1;
  save();

  // Auflösung auf dem Fernseher
  $("#s-question").classList.add("revealed");
  document.querySelectorAll("#answers .ans").forEach(function (el, k) {
    el.classList.add(k === q.correct ? "correct" : "wrong");
    el.insertAdjacentHTML("beforeend", '<span class="acount">' + counts[k] + "</span>");
  });
  var max = Math.max.apply(null, [1].concat(counts));
  $("#q-media").innerHTML = '<div class="chart">' + counts.map(function (c, k) {
    return '<div class="bar c' + k + (k === q.correct ? " ok" : "") + '">' +
      '<div class="bar-n">' + c + "</div>" +
      '<div class="bar-fill" style="height:' + (1 + (c / max) * 15) + 'vh"></div>' +
      '<div class="bar-s">' + SHAPES[k] + (k === q.correct ? " ✔" : "") + "</div></div>";
  }).join("") + "</div>";
  $("#q-info").textContent = q.info ? "💡 " + q.info : "";
  chime();
  updateNext();
}

function showBoard() {
  phase = "board";
  var list = ranked().slice(0, 5);
  $("#board").innerHTML = list.length ? list.map(function (p, i) {
    return '<div class="row" style="animation-delay:' + (i * 0.12) + 's">' +
      '<span class="rk">' + p.rank + "</span>" +
      '<span class="nm">' + esc(p.name) + (p.streak >= 3 ? " 🔥" : "") + "</span>" +
      (p.lastPoints ? '<span class="plus">+' + p.lastPoints + "</span>" : "") +
      '<span class="sc">' + p.score + "</span></div>";
  }).join("") : '<p class="muted">Noch keine Mitspieler</p>';
  show("s-board"); updateNext();
}

function showFinal() {
  phase = "final"; nextIndex = QS.length; save();
  var list = ranked();
  var medal = ["🥇", "🥈", "🥉"], delay = [3.5, 2, 0.5];
  $("#podium").innerHTML = [1, 0, 2].map(function (idx) {
    var p = list[idx];
    if (!p) return '<div class="pod p' + (idx + 1) + ' empty"></div>';
    return '<div class="pod p' + (idx + 1) + '" style="animation-delay:' + delay[idx] + 's">' +
      '<div class="pod-medal">' + medal[idx] + "</div>" +
      '<div class="pod-name">' + esc(p.name) + "</div>" +
      '<div class="pod-score">' + p.score + " Punkte</div>" +
      '<div class="pod-block">' + p.rank + "</div></div>";
  }).join("");
  $("#rest").innerHTML = list.slice(3).map(function (p) {
    return "<span>" + p.rank + ". " + esc(p.name) + " <b>" + p.score + "</b></span>";
  }).join("");
  show("s-final"); updateNext();
  setTimeout(function () { beep(523, 0.3, 0, "triangle", 0.15); }, 500);
  setTimeout(function () { beep(659, 0.3, 0, "triangle", 0.15); }, 2000);
  setTimeout(fanfare, 3500);
  setTimeout(function () {
    if (phase !== "final") return;
    broadcast(function (p) { return { t: "final", rank: p.rank, score: p.score, count: players.size }; });
  }, FINAL_PHONE_DELAY);
}

function kick(pid) {
  var p = players.get(pid); if (!p) return;
  send(p, { t: "kicked" });
  players.delete(pid); answers.delete(pid);
  renderPlayers(); save(); pushMod();
}

// Neue Runde: gleiche Spieler, Punkte auf 0, zurück in die Lobby.
function resetGame() {
  clearInterval(timerId); clearTimeout(preTimer);
  nextIndex = 0; qIndex = -1; answers = new Map(); lastCounts = null;
  players.forEach(function (p) { p.score = 0; p.streak = 0; p.lastResult = null; p.lastPoints = 0; });
  save();
  showLobby();
  players.forEach(function (p) { send(p, { t: "welcome", name: p.name, score: 0 }); send(p, { t: "lobby" }); });
}

// ---------- Ton ----------
var actx = null;
function unlockAudio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (actx && actx.state === "suspended") actx.resume();
}
function beep(f, d, delay, type, vol) {
  if (!actx || actx.state !== "running") return;
  var t = actx.currentTime + (delay || 0);
  var o = actx.createOscillator(), g = actx.createGain();
  o.type = type || "sine"; o.frequency.value = f;
  g.gain.setValueAtTime(vol || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(actx.destination);
  o.start(t); o.stop(t + d + 0.05);
}
function chime() { beep(784, 0.25, 0, "triangle"); beep(1047, 0.45, 0.12, "triangle"); }
function fanfare() {
  [523, 659, 784].forEach(function (f, i) { beep(f, 0.3, i * 0.15, "triangle", 0.2); });
  beep(1047, 1.0, 0.45, "triangle", 0.22);
}


// ---------- Bedienung am Fernseher ----------
function toggleFullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      var el = document.documentElement;
      (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    }
  } catch (e) {}
}

$("#next").addEventListener("click", next);
$("#fs").addEventListener("click", toggleFullscreen);
$("#sound").addEventListener("click", function () {
  // Reihenfolge wichtig: Vollbild verbraucht die Klick-Freigabe, daher zuletzt
  unlockAudio(); chime();
  $("#sound").hidden = true;
  toggleFullscreen();
});
$("#players").addEventListener("click", function (e) {
  var b = e.target.closest(".chip"); if (!b) return;
  var p = players.get(b.dataset.pid); if (!p) return;
  if (confirm("„" + p.name + "“ aus dem Spiel entfernen?")) kick(p.pid);
});
$("#btn-reset").addEventListener("click", function () {
  if (confirm("Neue Runde starten? Alle Punkte werden auf 0 gesetzt.")) resetGame();
});
document.addEventListener("keydown", function (e) {
  if (e.target.matches("input, textarea")) return;
  if (e.key === " " || e.key === "ArrowRight") {
    e.preventDefault(); if (!$("#next").hidden) next();
  } else if (e.key === "f" || e.key === "F") toggleFullscreen();
});
window.addEventListener("beforeunload", function (e) {
  if (phase !== "lobby" && phase !== "final") { e.preventDefault(); e.returnValue = ""; }
});

// ---------- Start ----------
(function init() {
  $("#quiz-title").textContent = QUIZ.title;
  $("#quiz-subtitle").textContent = QUIZ.subtitle || "";
  $("#quiz-subtitle").hidden = !QUIZ.subtitle;
  var s = load();
  if (s && s.room && s.key) {
    roomId = s.room; roomKey = s.key; nextIndex = s.nextIndex || 0;
    (s.players || []).forEach(function (p) {
      players.set(p.pid, { pid: p.pid, name: p.name, score: p.score, streak: p.streak, lastSeen: 0 });
    });
  } else if (cryptoAvailable()) {
    roomId = randId(6); roomKey = randId(16);   // 128-Bit-Schlüssel
    save();
  }
  startSnow($("#snow"), 70);
  showLobby();
  startChannel();
})();
