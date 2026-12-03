"use strict";
// =====================================================================
//  Übertragung: verschlüsselte Nachrichten über einen öffentlichen
//  MQTT-Weiterleitungsdienst (WebSocket). Der Dienst sieht nur
//  verschlüsselte Daten (AES-GCM). Der Schlüssel steckt im QR-Code
//  hinter dem # und wird nie an einen Server geschickt.
// =====================================================================
var BROKERS = [
  { host: "broker.emqx.io", port: 8084, path: "/mqtt", ssl: true },
  { host: "broker.hivemq.com", port: 8884, path: "/mqtt", ssl: true }
];
var TOPIC_ROOT = "wq26-x7k";
var HELLO_MS = 4000;     // so oft melden sich Handys beim Fernseher
var ONLINE_MS = 13000;   // ohne Meldung in dieser Zeit gilt ein Gerät als offline

function b64e(bytes) {
  var s = "";
  for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64d(str) {
  str = String(str).replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  var s = atob(str), a = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}
function randId(nBytes) {
  var a = new Uint8Array(nBytes);
  crypto.getRandomValues(a);
  return b64e(a);
}
function readHash() {
  var o = {};
  location.hash.replace(/^#/, "").split("&").forEach(function (kv) {
    var i = kv.indexOf("=");
    if (i > 0) o[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
  });
  return o;
}
function cryptoAvailable() { return !!(window.crypto && crypto.subtle && window.TextEncoder); }

// room/key: aus dem QR-Code · myId: eigene Adresse · listen: Thema, auf dem man empfängt
function Channel(room, keyB64, myId, listen, onMsg, onState) {
  var self = this;
  this.base = TOPIC_ROOT + "/" + room + "/";
  this.myId = myId; this.listen = listen;
  this.onMsg = onMsg; this.onState = onState || function () {};
  this.client = null; this.connected = false;
  this.seen = {}; this.seenList = [];
  this.sendChain = Promise.resolve(); this.recvChain = Promise.resolve();
  this.outbox = [];
  this.clientId = "wq" + randId(9).replace(/[^A-Za-z0-9]/g, "x");
  this.keyP = crypto.subtle.importKey("raw", b64d(keyB64), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  this.keyP.catch(function (e) { self.onState("error", "Schlüssel ungültig (" + e.message + ")"); });
  this.connect(0);
}

Channel.prototype.connect = function (attempt) {
  var self = this;
  var b = BROKERS[attempt % BROKERS.length];
  var c;
  try { c = new Paho.Client(b.host, b.port, b.path, this.clientId); }
  catch (e) { this.onState("error", e.message); return; }
  this.client = c; this.connected = false;
  var retry = function (nextAttempt, delay) {
    setTimeout(function () { if (c === self.client) self.connect(nextAttempt); }, delay);
  };
  c.onConnectionLost = function (r) {
    if (c !== self.client) return;
    self.connected = false;
    self.onState("lost", (r && r.errorMessage) || "");
    retry(0, 1500);
  };
  c.onMessageArrived = function (m) {
    if (c !== self.client) return;
    var s; try { s = m.payloadString; } catch (e) { return; }
    self.receive(s);
  };
  this.onState("connecting", b.host);
  c.connect({
    useSSL: !!b.ssl, timeout: 8, keepAliveInterval: 20, cleanSession: true,
    onSuccess: function () {
      if (c !== self.client) return;
      c.subscribe(self.base + self.listen, {
        qos: 1,
        onSuccess: function () {
          if (c !== self.client) return;
          self.connected = true;
          self.onState("connected", b.host);
          self.flush();
        },
        onFailure: function () { self.onState("error", "Abonnieren fehlgeschlagen"); try { c.disconnect(); } catch (e) {} }
      });
    },
    onFailure: function (e) {
      if (c !== self.client) return;
      self.onState("failed", b.host + ": " + ((e && e.errorMessage) || "keine Verbindung"));
      // nächsten Dienst probieren; nach einer vollen Runde etwas länger warten
      var next = attempt + 1;
      retry(next, next % BROKERS.length === 0 ? 4000 : 500);
    }
  });
};

// Nachricht verschlüsseln und an ein Thema schicken ("h" = Fernseher, "c/<id>" = ein Handy)
Channel.prototype.send = function (to, obj) {
  var self = this;
  obj.f = this.myId;
  obj.mid = randId(6);
  var plain = new TextEncoder().encode(JSON.stringify(obj));
  this.sendChain = this.sendChain.then(function () { return self.keyP; }).then(function (key) {
    var iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, plain).then(function (ct) {
      self.publish(self.base + to, b64e(iv) + "." + b64e(new Uint8Array(ct)));
    });
  }).catch(function (e) { self.onState("error", "Verschlüsselung: " + (e && e.message)); });
};

Channel.prototype.publish = function (topic, payload) {
  if (this.connected) {
    try { this.client.send(topic, payload, 1, false); return; } catch (e) { this.connected = false; }
  }
  this.outbox.push([topic, payload]);
  if (this.outbox.length > 100) this.outbox.shift();
};

Channel.prototype.flush = function () {
  var o = this.outbox; this.outbox = [];
  for (var i = 0; i < o.length; i++) this.publish(o[i][0], o[i][1]);
};

Channel.prototype.receive = function (str) {
  var self = this;
  var parts = String(str).split(".");
  if (parts.length !== 2) return;
  this.recvChain = this.recvChain.then(function () { return self.keyP; }).then(function (key) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(parts[0]) }, key, b64d(parts[1]));
  }).then(function (pt) {
    var obj = JSON.parse(new TextDecoder().decode(pt));
    if (obj.mid) {                       // Doppelte Zustellung ignorieren
      if (self.seen[obj.mid]) return;
      self.seen[obj.mid] = 1; self.seenList.push(obj.mid);
      if (self.seenList.length > 500) delete self.seen[self.seenList.shift()];
    }
    try { self.onMsg(obj); } catch (e) { if (window.dbg) dbg("Fehler bei Nachricht: " + e.message); }
  }).catch(function () { /* nicht entschlüsselbar → fremde Nachricht, ignorieren */ });
};
