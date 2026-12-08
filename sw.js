// Glide Calendar offline support.
// The page itself comes from the network whenever it can, so a new version shows the next time
// you open the app; the saved copy is used when you're offline. Other files refresh in the background.
const CACHE = "glide-v2";
const SHELL = ["./", "index.html", "manifest.webmanifest", "jszip.min.js",
  "fonts/figtree-latin-wght-normal.woff2", "fonts/bricolage-grotesque-latin-wght-normal.woff2",
  "icons/icon-192.png", "icons/icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function timeout(ms) { return new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms)); }
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const isPage = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  e.respondWith(caches.open(CACHE).then(async cache => {
    const key = isPage ? new URL("./", location.href).href : req;
    if (isPage) {
      try {
        const res = await Promise.race([fetch(req.url.split("#")[0], {cache: "no-store"}), timeout(4000)]);
        if (res && res.ok) {
          const page = res.redirected ? new Response(await res.blob(), {status: res.status, headers: res.headers}) : res;
          cache.put(key, page.clone()); return page;
        }
      } catch (err) {}
      return (await cache.match(key)) || (await cache.match(req, {ignoreSearch: true})) || fetch(req);
    }
    const hit = await cache.match(req, {ignoreSearch: true});
    const fresh = fetch(req, {cache: "no-cache"}).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || fresh;
  }));
});
