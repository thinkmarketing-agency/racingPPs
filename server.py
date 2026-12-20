"""Serve the local prototype and cache the PuntersEdge schedule."""
import argparse
from base64 import b64encode
from datetime import date, datetime, timezone
from functools import partial
from hmac import compare_digest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading
import time
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parent
PUBLIC_FILES = {
    "/", "/index.html", "/styles.css", "/app.js", "/assets/track-hero.jpg",
    "/branding/logos/racingpps-horizontal-dark.svg",
    "/branding/logos/racingpps-horizontal-mono.svg",
    "/branding/logos/racingpps-mark-mono.svg",
}
SHARE_FILES = {"/share": "share.html", "/share-card.jpg": "assets/share-card.jpg"}
BOARD = "https://api.puntersedge.online/v1/racing/tote?country=US%2CCA"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def load_schedule(key):
    request = Request(BOARD, headers={"X-API-Key": key})
    with build_opener(NoRedirect).open(request, timeout=12) as response:
        board = json.load(response)

    tracks = {}
    for race in board["races"]:
        if str(race.get("category", "")).lower() not in {"horse", "thoroughbred"}:
            continue
        number = race.get("race_number")
        if not isinstance(number, int) or number < 1:
            continue
        code = race.get("track_code") or race["venue"]
        track = tracks.setdefault(code, {"id": code, "name": race["venue"], "location": race.get("country", ""), "cards": {}})
        tote = race.get("tote") or {}
        if str(tote.get("status", "")).lower() in {"abandoned", "cancelled", "canceled"}:
            continue
        track["cards"][number] = {
            "number": number, "postTime": race.get("post_time"), "type": tote.get("race_class"),
            "surface": tote.get("surface"), "distance": tote.get("distance_furlongs"),
            "distanceMeters": tote.get("distance_m"), "purse": tote.get("purse"),
            "currency": tote.get("purse_currency"),
        }

    result = []
    for track in sorted(tracks.values(), key=lambda item: item["name"].casefold()):
        if track["cards"]:
            track["cards"] = sorted(track["cards"].values(), key=lambda card: card["number"])
            result.append(track)
    return {"date": date.fromisoformat(board["date"]).isoformat(), "updatedAt": datetime.now(timezone.utc).isoformat(), "tracks": result}


class ScheduleCache:
    def __init__(self):
        self.lock = threading.Lock()
        self.schedule = None
        self.next_refresh = 0

    def get(self, key):
        if not key:
            return None
        with self.lock:
            if time.monotonic() >= self.next_refresh:
                try:
                    self.schedule = load_schedule(key)
                    self.next_refresh = time.monotonic() + 900
                except (OSError, URLError, ValueError, KeyError, TypeError):
                    self.schedule = None
                    self.next_refresh = time.monotonic() + 60
            return self.schedule


class PreviewHandler(SimpleHTTPRequestHandler):
    def parse_request(self):
        if not super().parse_request():
            return False
        if self.command in {"GET", "HEAD"} and self.path.split("?", 1)[0] in SHARE_FILES:
            return True
        authorization = self.headers.get("Authorization", "").encode("utf-8")
        if compare_digest(authorization, self.server.demo_authorization):
            return True
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="Racing PPs Demo", charset="UTF-8"')
        self.send_header("Content-Length", "0")
        self.end_headers()
        return False

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_head(self):
        path = self.path.split("?", 1)[0]
        if path in SHARE_FILES:
            self.path = "/" + SHARE_FILES[path]
        elif path not in PUBLIC_FILES:
            self.send_error(404)
            return None
        return super().send_head()

    def do_GET(self):
        if self.path.split("?", 1)[0] != "/api/racing":
            super().do_GET()
            return
        schedule = self.server.schedule_cache.get(self.server.api_key)
        payload = json.dumps(schedule if schedule is not None else {"error": "Live schedule unavailable"}).encode()
        self.send_response(200 if schedule is not None else 503)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--key-file", type=Path)
    parser.add_argument("--auth-file", type=Path, required=True)
    args = parser.parse_args()
    key = os.environ.get("PUNTERSEDGE_API_KEY")
    if not key and args.key_file:
        key = args.key_file.read_text().strip()
    if not key:
        parser.error("Set PUNTERSEDGE_API_KEY or pass --key-file with a private path outside the repo.")
    try:
        credentials = args.auth_file.read_text(encoding="utf-8").rstrip("\r\n")
    except (OSError, UnicodeError):
        parser.error("Could not read the demo credentials file.")
    username, separator, password = credentials.partition(":")
    if not (username and separator and password) or "\n" in credentials or "\r" in credentials:
        parser.error("The credentials file must contain one username:password line.")
    handler = partial(PreviewHandler, directory=ROOT)
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        server.demo_authorization = b"Basic " + b64encode(credentials.encode("utf-8"))
        server.api_key = key
        server.schedule_cache = ScheduleCache()
        print(f"Racing PPs preview at http://{args.bind}:{args.port}/", flush=True)
        server.serve_forever()
