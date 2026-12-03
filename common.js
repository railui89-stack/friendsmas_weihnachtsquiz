// Gemeinsame Einstellungen für Moderation (index.html) und Handys (play.html).
// Tipp: Den Präfix auf etwas Eigenes ändern, damit sich niemand zufällig in denselben Raum verirrt.
const PEER_PREFIX = "weihnachtsquiz-2026-x7k-";
// PIN für die Moderator-Fernbedienung (moderator.html). Bitte ändern!
const MODERATOR_PIN = "2412";
const COLORS = ["#e21b3c", "#1368ce", "#d89e00", "#26890c"];
const SHAPES = ["▲", "◆", "●", "■"];

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function startSnow(canvas, count) {
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0;
  const flakes = [];
  function size() { w = canvas.width = innerWidth; h = canvas.height = innerHeight; }
  size();
  addEventListener("resize", size);
  for (let i = 0; i < (count || 80); i++) {
    flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 3, s: 0.3 + Math.random(), d: Math.random() * 6.28 });
  }
  (function loop() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    for (const f of flakes) {
      f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.5;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(loop);
  })();
}

// ---------- Diagnose: URL mit ?debug=1 öffnen → Verbindungsprotokoll wird eingeblendet ----------
var DEBUG = /[?&]debug/.test(location.search);
function dbg(m) {
  if (!DEBUG) return;
  var el = document.getElementById("dbg");
  if (!el) { el = document.createElement("pre"); el.id = "dbg"; document.body.appendChild(el); }
  var t = new Date().toTimeString().slice(0, 8);
  el.textContent = (t + " " + String(m).slice(0, 300) + "\n" + el.textContent).slice(0, 8000);
}
function peerOpts() {
  if (!DEBUG) return { debug: 0 };
  return { debug: 3, logFunction: function () {
    dbg(Array.prototype.slice.call(arguments).map(function (a) {
      try { return typeof a === "object" ? JSON.stringify(a) : String(a); } catch (e) { return String(a); }
    }).join(" "));
  } };
}
function iceState(c) {
  try { return c && c.peerConnection ? c.peerConnection.iceConnectionState : "keine"; } catch (e) { return "?"; }
}
window.addEventListener("error", function (e) { dbg("JS-Fehler: " + e.message); });
window.addEventListener("unhandledrejection", function (e) { dbg("Promise-Fehler: " + (e.reason && e.reason.message || e.reason)); });
if (DEBUG) window.addEventListener("load", function () { dbg("Browser: " + navigator.userAgent); dbg("WebRTC: " + (typeof RTCPeerConnection)); });
