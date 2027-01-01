/* Daqiqa Hadifa service worker: offline shell for the single-file site.
   Same-origin GETs are cached; cross-origin (fonts, videos.json) always
   goes to the network so follower/view counts stay live. */
var CACHE = "daqiqa-hadifa-v40";
self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(["./", "./assets/manifest.webmanifest", "./assets/logo.svg", "./assets/logo-transparent.svg", "./favicon.svg", "./assets/badge.svg", "./assets/thumbs/7725556184760995079-lg.svg"]);
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* live data: network only */
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("./", copy); });
        return res;
      }).catch(function () {
        return caches.match("./", { ignoreSearch: true });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});

/* web push: rafqa prayer reminder, works even when the site is closed */
self.addEventListener("push", function (e) {
  var data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) {
    data = { body: e.data ? e.data.text() : "" };
  }
  var title = data.title || "دقيقة هادفة — رفقة دقيقة";
  var opts = {
    body: data.body || "صلّيت؟ علّم على صلاتك عشان صحابك يشوفوا تقدمك",
    tag: data.tag || "rafqa-prayer",
    lang: "ar",
    dir: "rtl",
    icon: "./assets/logo.svg",
    badge: "./assets/badge.svg",
    data: { url: data.url || "./#rafqa" }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var rawUrl = (e.notification.data && e.notification.data.url) || "./";
  var url = "./#rafqa";
  try {
    var parsed = new URL(rawUrl, self.location.origin);
    if (parsed.origin === self.location.origin) url = parsed.pathname + parsed.search + parsed.hash;
  } catch (err) { /* keep safe same-origin fallback */ }
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ("focus" in list[i]) {
          if ("navigate" in list[i]) list[i].navigate(url).catch(function () {});
          return list[i].focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
