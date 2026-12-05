// Gemeinsame Einstellungen für Fernseher (index.html), Moderator (moderator.html) und Gäste (play.html).

// PIN für die Moderator-Fernbedienung. Bitte ändern!
var MODERATOR_PIN = "2412";

var COLORS = ["#e63946", "#48cae4", "#ffd15c", "#4ade80"];
var SHAPES = ["▲", "◆", "●", "■"];

function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function startSnow(canvas, count) {
  var ctx = canvas.getContext("2d");
  var w = 0, h = 0, flakes = [];
  function size() { w = canvas.width = innerWidth; h = canvas.height = innerHeight; }
  size();
  addEventListener("resize", size);
  for (var i = 0; i < (count || 80); i++) {
    flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 3, s: 0.3 + Math.random(), d: Math.random() * 6.28 });
  }
  (function loop() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    for (var j = 0; j < flakes.length; j++) {
      var f = flakes[j];
      f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.5;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(loop);
  })();
}

// ---------- Diagnose: URL mit ?debug=1 öffnen → Protokoll wird eingeblendet ----------
var DEBUG = /[?&]debug/.test(location.search);
function dbg(m) {
  if (!DEBUG) return;
  var el = document.getElementById("dbg");
  if (!el) { el = document.createElement("pre"); el.id = "dbg"; document.body.appendChild(el); }
  var t = new Date().toTimeString().slice(0, 8);
  el.textContent = (t + " " + String(m).slice(0, 300) + "\n" + el.textContent).slice(0, 8000);
}
window.addEventListener("error", function (e) { dbg("JS-Fehler: " + e.message); });
window.addEventListener("unhandledrejection", function (e) { dbg("Promise-Fehler: " + (e.reason && e.reason.message || e.reason)); });
if (DEBUG) window.addEventListener("load", function () {
  dbg("Browser: " + navigator.userAgent);
  dbg("Verschlüsselung verfügbar: " + (window.crypto && crypto.subtle ? "ja" : "NEIN"));
});

// ---------- Lichterkette am oberen Rand ----------
(function addFairyLights() {
  var n = document.body.classList.contains("host") ? 30 : 12;
  var el = document.createElement("div");
  el.className = "fairy-lights";
  el.setAttribute("aria-hidden", "true");
  for (var i = 0; i < n; i++) { var b = document.createElement("div"); b.className = "bulb"; el.appendChild(b); }
  document.body.insertBefore(el, document.body.firstChild);
})();
