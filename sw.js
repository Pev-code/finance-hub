// Finance Hub service worker.
// Network-first for HTML and JS (always get the latest code), cache-first
// for fonts and icons (they rarely change). This guarantees that code
// updates land on the very next app open.
var CACHE = "finance-hub-v16";
var CORE = ["./", "index.html", "app.js?v=15", "manifest.json", "icons/icon-192.png", "icons/icon-512.png", "pdf-parser.mjs", "lib/pdf.min.mjs", "lib/pdf.worker.min.mjs"];
var FONTS_CSS = "https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap";
var FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      cache.add(FONTS_CSS).catch(function () {});
      return cache.addAll(CORE);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && FONT_HOSTS.indexOf(url.hostname) === -1) return;

  // Fonts and icons: cache-first (they rarely change).
  if (!sameOrigin || /\.(png|ico|woff2?)(\?|$)/i.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (res) {
            if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
            return res;
          });
        });
      })
    );
    return;
  }

  // HTML and JS: network-first so code updates land immediately.
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var clone = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, clone); });
      }
      return res;
    }).catch(function () {
      return caches.match(req);
    })
  );
});
