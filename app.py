"""Vercel entrypoint for the password-protected Racing PPs demo."""
from base64 import b64encode
from hmac import compare_digest
import os

from flask import Flask, abort, jsonify, request, send_from_directory

from server import PUBLIC_FILES, ROOT, SHARE_FILES, ScheduleCache

app = Flask(__name__, static_folder=None)
schedule_cache = ScheduleCache()


@app.before_request
def require_demo_sign_in():
    if request.endpoint == "share_page":
        return None
    username = os.environ.get("DEMO_USERNAME")
    password = os.environ.get("DEMO_PASSWORD")
    if not username or not password or ":" in username:
        return "Demo sign-in is not configured.", 503
    expected = b"Basic " + b64encode(f"{username}:{password}".encode("utf-8"))
    provided = request.headers.get("Authorization", "").encode("utf-8")
    if not compare_digest(provided, expected):
        return "", 401, {"WWW-Authenticate": 'Basic realm="Racing PPs Demo", charset="UTF-8"'}


@app.after_request
def keep_demo_responses_private(response):
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/share")
@app.get("/share-card.jpg")
def share_page():
    return send_from_directory(ROOT, SHARE_FILES[request.path])


@app.get("/api/racing")
def racing():
    schedule = schedule_cache.get(os.environ.get("PUNTERSEDGE_API_KEY"))
    if schedule is None:
        return jsonify(error="Live schedule unavailable"), 503
    return jsonify(schedule)


@app.get("/", defaults={"path": "index.html"})
@app.get("/<path:path>")
def demo_file(path):
    # Keep these files behind the same gate as the racing endpoint.
    if f"/{path}" not in PUBLIC_FILES:
        abort(404)
    return send_from_directory(ROOT, path, conditional=False)
