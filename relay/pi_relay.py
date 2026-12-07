#!/usr/bin/env python3
"""Glide calendar relay for a Raspberry Pi (or any always-on computer).

Glide asks this relay for a calendar link when the calendar's own server won't let a web
page read it directly. The relay fetches the link and hands the calendar back to Glide.
It only fetches iCloud and Google Calendar links, only answers Glide's own web address,
keeps nothing, and logs nothing about the link (links are sent in the request body).

It listens on this computer only. Put it on https with Tailscale so only your own devices
can reach it:  tailscale serve --bg --https=443 localhost:8787
Then paste https://<pi-name>.<your-tailnet>.ts.net into Glide's Relay field.

Set GLIDE_ORIGIN if Glide runs somewhere other than the address below.
"""
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ALLOWED_ORIGIN = os.environ.get("GLIDE_ORIGIN", "https://andrewcopeland20.github.io")
ALLOWED_HOSTS = [re.compile(r"^([a-z0-9-]+\.)*icloud\.com$", re.I), re.compile(r"^calendar\.google\.com$", re.I)]
SCHEMES = ("https",)
PORT = int(os.environ.get("GLIDE_RELAY_PORT", "8787"))
MAX_BYTES = 10 * 1024 * 1024


def allowed(url):
    p = urllib.parse.urlsplit(url)
    return p.scheme in SCHEMES and any(h.match(p.hostname or "") for h in ALLOWED_HOSTS)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None  # redirects are followed by hand below, so every hop is checked


OPENER = urllib.request.build_opener(NoRedirect)


def fetch(url):
    """Returns (status, bytes or message)."""
    for _ in range(5):
        if not allowed(url):
            return 400, b"Only iCloud and Google Calendar links are allowed."
        req = urllib.request.Request(url, headers={"Accept": "text/calendar, text/plain;q=0.8, */*;q=0.5", "User-Agent": "glide-relay"})
        try:
            with OPENER.open(req, timeout=20) as r:
                data = r.read(MAX_BYTES + 1)
                if len(data) > MAX_BYTES:
                    return 413, b"Calendar too large."
                return 200, data
        except urllib.error.HTTPError as e:
            loc = e.headers.get("Location")
            if 300 <= e.code < 400 and loc:
                url = urllib.parse.urljoin(url, loc)
                continue
            return (404 if e.code in (403, 404) else 502), f"The calendar server said {e.code}.".encode()
        except Exception:
            return 502, b"Couldn't reach the calendar server."
    return 502, b"Too many redirects."


class Relay(BaseHTTPRequestHandler):
    server_version = "glide-relay"
    sys_version = ""

    def log_message(self, *args):
        pass  # log nothing; the links are private

    def cors(self):
        self.send_header("Access-Control-Allow-Origin", ALLOWED_ORIGIN)
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400")
        self.send_header("Vary", "Origin")
        self.send_header("Cache-Control", "no-store")

    def reply(self, status, body, ctype="text/plain; charset=utf-8"):
        self.send_response(status)
        self.cors()
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        self.reply(405, b"Glide relay is running. Glide sends calendar links here; there's nothing to see in a browser.")

    def do_POST(self):
        if self.headers.get("Origin") != ALLOWED_ORIGIN:
            return self.reply(403, b"This relay only answers Glide.")
        n = int(self.headers.get("Content-Length") or 0)
        if n > 2048:
            return self.reply(400, b"Link too long.")
        link = self.rfile.read(n).decode("utf-8", "replace").strip()
        link = re.sub(r"^webcals?://", "https://", link, flags=re.I)
        status, body = fetch(link)
        self.reply(status, body, "text/calendar; charset=utf-8" if status == 200 else "text/plain; charset=utf-8")


if __name__ == "__main__":
    print(f"Glide relay listening on 127.0.0.1:{PORT} for {ALLOWED_ORIGIN}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Relay).serve_forever()
