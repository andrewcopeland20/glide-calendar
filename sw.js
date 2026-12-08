// Glide Calendar offline support.
// The app always opens instantly from its saved copy. It then checks for a newer version in the
// background; if there is one, it saves it and tells the open page, which offers a one-tap update.
// Either way, the next time you open the app you get the newest version.
const CACHE = "glide-v2";
const SHELL = ["./", "index.html", "manifest.webmanifest", "jszip.min.js",
  "fonts/figtree-latin-wght-normal.woff2", "fonts/bricolage-grotesque-latin-wght-normal.woff2",
  "icons/icon-192.png", "icons/icon-180.png"];
const PAGE = new URL("./", location.href).href;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Fetch the page past the browser's HTTP cache and save it. Returns true if it differs from the saved copy.
async function refreshPage() {
  try {
    const cache = await caches.open(CACHE);
    const res = await fetch(PAGE, {cache: "no-store"});
    if (!res || !res.ok) return false;
    const text = await res.text();
    const old = await cache.match(PAGE);
    const oldText = old ? await old.text() : null;
    if (text === oldText) return false;
    await cache.put(PAGE, new Response(text, {status: 200, headers: {"Content-Type": "text/html; charset=utf-8"}}));
    return oldText !== null;
  } catch (err) { return false; }
}

self.addEventListener("message", e => {
  if (!e.data || e.data.type !== "glide-check") return;
  e.waitUntil(refreshPage().then(changed => { if (changed && e.source) e.source.postMessage({type: "glide-update"}); }));
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const isPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isPage) {
      const hit = (await cache.match(PAGE)) || (await cache.match(req, {ignoreSearch: true}));
      if (hit) return hit;
      await refreshPage();
      return (await cache.match(PAGE)) || fetch(req);
    }
    const hit = await cache.match(req, {ignoreSearch: true});
    const fresh = fetch(req, {cache: "no-cache"}).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || fresh;
  }));
});
