/* Hoody's Kitchen service worker: app shell cache + push notifications */
const CACHE = "hk-shell-v1";
const SHELL = ["./", "index.html", "admin.html", "styles.css", "admin.css", "app.js", "admin.js", "pwa.js", "touch-fx.js", "logo-mark.png", "logo.png", "icon-192.png", "404.html"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* Pages: network first (so updates show up), cached copy when offline.
   Own static files: cached copy first, refreshed in the background.
   Everything else (Supabase, fonts, photos) goes straight to the network. */
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.mode === "navigate"){
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); return r; })
      .catch(() => caches.match(req).then(r => r || caches.match("404.html"))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok){ const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = {body: e.data && e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.title || "Hoody’s Kitchen", {
    body: d.body || "",
    icon: "icon-192.png",
    badge: "badge-96.png",
    dir: "rtl", lang: "ar",
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: {url: d.url || "./"}
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    const open = list.find(c => c.url.split("?")[0].split("#")[0] === target.split("?")[0].split("#")[0]);
    return open ? open.focus() : self.clients.openWindow(target);
  }));
});
