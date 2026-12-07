// Glide calendar relay for Cloudflare Workers.
//
// Glide asks this relay for a calendar link when the calendar's own server won't let a
// web page read it directly. The relay fetches the link and hands the calendar back to Glide.
// It only fetches iCloud and Google Calendar links, only answers Glide's own web address,
// keeps nothing, and logs nothing about the link (links are sent in the request body, not the URL).
//
// ALLOWED_ORIGIN: the web address Glide runs at, with no path. Change it if you host Glide elsewhere,
// or set a Worker variable named ALLOWED_ORIGIN, which takes precedence.
const ALLOWED_ORIGIN = "https://andrewcopeland20.github.io";
const ALLOWED_HOSTS = [/^([a-z0-9-]+\.)*icloud\.com$/i, /^calendar\.google\.com$/i];
const MAX_BYTES = 10 * 1024 * 1024;

export default {
  async fetch(request, env) {
    const origin = (env && env.ALLOWED_ORIGIN) || ALLOWED_ORIGIN;
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
      "Cache-Control": "no-store",
    };
    const say = (status, text) => new Response(text, { status, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8" } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return say(405, "Glide relay is running. Glide sends calendar links here; there's nothing to see in a browser.");
    if (request.headers.get("Origin") !== origin) return say(403, "This relay only answers Glide.");

    let target;
    try {
      const body = (await request.text()).trim().replace(/^webcals?:\/\//i, "https://");
      if (body.length > 2048) return say(400, "Link too long.");
      target = new URL(body);
    } catch (e) {
      return say(400, "That isn't a link.");
    }

    for (let hop = 0; hop < 5; hop++) {
      if (target.protocol !== "https:" || !ALLOWED_HOSTS.some(h => h.test(target.hostname))) return say(400, "Only iCloud and Google Calendar links are allowed.");
      let r;
      try {
        r = await fetch(target.href, { redirect: "manual", headers: { "Accept": "text/calendar, text/plain;q=0.8, */*;q=0.5" } });
      } catch (e) {
        return say(502, "Couldn't reach the calendar server.");
      }
      const loc = r.headers.get("Location");
      if (r.status >= 300 && r.status < 400 && loc) { target = new URL(loc, target); continue; }
      if (!r.ok) return say(r.status === 404 || r.status === 403 ? 404 : 502, `The calendar server said ${r.status}.`);
      if (+(r.headers.get("Content-Length") || 0) > MAX_BYTES) return say(413, "Calendar too large.");
      const text = await r.text();
      if (text.length > MAX_BYTES) return say(413, "Calendar too large.");
      return new Response(text, { status: 200, headers: { ...cors, "Content-Type": "text/calendar; charset=utf-8" } });
    }
    return say(502, "Too many redirects.");
  },
};
