"""Run the app's Python backend locally with the synthetic sample data.

    python3 demo/server.py [--port 0]

It serves the real routes in worker/app_backend.py on 127.0.0.1 for the fictional sample desk
(demo/sample-manifest.json, copied to demo/sample_config.py), with stand-ins for what the Effective
runtime provides: an in-memory SQLite database built from worker/migrations, in-memory file storage
and an Effective client that answers every SERFF call with "not available in the local demo". It
saves the sample issues in demo/sample_editions through the app's own store (worker/store.py), as
the agent's save_draft_edition tool does. Nothing leaves this computer and nothing is saved:
stopping the server discards everything. ui/scripts/demo.mjs starts it together with the interface
(`pnpm demo`).
"""
import argparse
import asyncio
import json
import sqlite3
import sys
import types
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKER = HERE.parent / "worker"
sys.path.insert(0, str(HERE))
import sample_config  # noqa: E402

DEMO_USER = "local-demo-user"


# --- What the Effective runtime provides ---------------------------------------------------------

class _Response:
    def __init__(self, body, status=200, headers=None):
        self.body, self.status, self.headers = body, status, dict(headers or {})


class _Rows(list):
    def to_py(self):
        return list(self)


class _Result:
    def __init__(self, rows, changes=0):
        self.results = _Rows(rows)
        self.meta = {"changes": changes}


class _Statement:
    def __init__(self, db, sql, args=()):
        self._db, self._sql, self._args = db, sql, args

    def bind(self, *args):
        return _Statement(self._db, self._sql, args)

    async def all(self):
        cursor = self._db.execute(self._sql, self._args)
        names = [c[0] for c in cursor.description or []]
        return _Result([dict(zip(names, row)) for row in cursor.fetchall()])

    async def run(self):
        cursor = self._db.execute(self._sql, self._args)
        self._db.commit()
        return _Result([], cursor.rowcount)


class _Database:
    def __init__(self):
        self._db = sqlite3.connect(":memory:")
        for migration in sorted((WORKER / "migrations").glob("*.sql")):
            self._db.executescript(migration.read_text())

    def prepare(self, sql):
        return _Statement(self._db, sql)


class _Text:
    def __init__(self, text):
        self._text = text

    async def text(self):
        return self._text


class _Files(dict):
    async def get(self, key):
        return _Text(self[key]) if key in self else None

    async def put(self, key, value):
        self[key] = value

    async def delete(self, key):
        self.pop(key, None)


class _Effective:
    """SERFF is not available locally."""

    async def post(self, path, body):
        return {"ok": False, "status": 501, "body": {"error": "Not available in the local demo"}}

    async def get(self, path):
        return {"ok": False, "status": 501, "body": {"error": "Not available in the local demo"}}


class _Request:
    def __init__(self, method, url, body):
        self.method, self.url, self._body = method, url, body

    async def text(self):
        return self._body.decode("utf-8")

    async def json(self):
        return json.loads(self._body or b"null")


def _load_backend():
    sys.modules["workers"] = types.SimpleNamespace(Response=_Response)
    sys.modules["app_config"] = sample_config
    sys.path.insert(0, str(WORKER))
    import app_backend
    return app_backend


async def _seed(app):
    """The sample issues as the producer leaves them, plus a published issue, its run and a reader note."""
    import store
    editions = sorted((HERE / "sample_editions").glob("issue-*.md"), key=lambda p: int(p.stem.split("-")[1]))
    for path in editions:
        number = int(path.stem.split("-")[1])
        text = path.read_text()
        title = text.split("\n# ", 1)[1].split("\n", 1)[0]
        await store.save_draft_edition(app, number, title, text)
        window = f"{text.split('window_start: ')[1][:10]}/{text.split('window_end: ')[1][:10]}"
        await store.record_run(app, f"sample-session-{number}", window, "succeeded", None, number,
                               {"qualified": 4, "notes": "Fictional sample run"})
    # A reviewer published the first issue; the latest is still a draft.
    await app.DB.prepare("UPDATE editions SET status = 'published' WHERE issue_number = 1").run()
    await app.DB.prepare(
        "INSERT INTO feedback (edition_id, source, sender_name, body, status, received_at) "
        "VALUES (1, 'chat', 'Sample reader', ?, 'triaged', ?)"
    ).bind("Could the liquor stories say which states a new sublimit applies in?",
           datetime.now(timezone.utc).isoformat(timespec="seconds")).run()
    return len(editions)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--port", type=int, default=0, help="0 picks a free port")
    args = parser.parse_args()

    backend = _load_backend()
    db = _Database()
    app = types.SimpleNamespace(APP_ID=sample_config.CONFIG["appId"], identity={"userId": DEMO_USER},
                                DB=db, BLOBS=_Files(), effective=_Effective())
    loop = asyncio.new_event_loop()
    editions = loop.run_until_complete(_seed(app))

    class Handler(BaseHTTPRequestHandler):
        def _serve(self):
            length = int(self.headers.get("content-length") or 0)
            request = _Request(self.command, f"http://127.0.0.1{self.path}", self.rfile.read(length))
            response = loop.run_until_complete(backend.fetch(request, app))
            body = response.body if isinstance(response.body, bytes) else str(response.body).encode("utf-8")
            self.send_response(response.status)
            for name, value in response.headers.items():
                self.send_header(name, value)
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_GET = do_POST = do_PUT = _serve

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", args.port), Handler)
    # demo.mjs reads this line to find the port.
    print(json.dumps({"port": server.server_address[1], "editions": editions}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
