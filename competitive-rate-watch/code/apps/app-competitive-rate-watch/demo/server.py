"""Run the app's Python backend locally with the synthetic sample data.

    python3 demo/server.py [--port 0]

It serves the real routes in worker/app_backend.py on 127.0.0.1, with stand-ins for what the Effective
runtime provides: an in-memory SQLite database built from worker/migrations, in-memory file storage
holding the sample dataset, and an Effective client that answers every SERFF and email call with
"not available in the local demo". Nothing leaves this computer and nothing is saved: stopping the
server discards everything. ui/scripts/demo.mjs starts it together with the interface (`pnpm demo`).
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
import sample_data  # noqa: E402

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
    """SERFF, email and the member list are not available locally."""

    async def post(self, path, body):
        if path == "/serff/command" and body.get("commandId") == "serff.sql":
            return {"ok": True, "status": 200, "body": {"data": {"records": []}}}
        if path == "/serff/command":
            return {"ok": True, "status": 200, "body": {"text": ""}}
        return {"ok": False, "status": 501, "body": {"error": "Not available in the local demo"}}

    async def get(self, path):
        return {"ok": False, "status": 501, "body": {"error": "Not available in the local demo"}}


class _Jobs:
    """A refresh needs SERFF access, so the demo records it as failed right away."""

    def __init__(self, db):
        self._db = db

    async def send(self, name, payload, timeout_seconds=None):
        detail = {"error": "The local demo has no SERFF access. Deploy the app to Effective to refresh."}
        await self._db.prepare(
            "UPDATE refresh_runs SET status = 'failed', detail = ?, finished_at = ? WHERE id = ?"
        ).bind(json.dumps(detail), datetime.now(timezone.utc).isoformat(timespec="seconds"),
               payload["runId"]).run()
        return "local-demo"


class _Request:
    def __init__(self, method, url, body):
        self.method, self.url, self._body = method, url, body

    async def text(self):
        return self._body.decode("utf-8")

    async def json(self):
        return json.loads(self._body or b"null")


def _load_backend():
    sys.modules["workers"] = types.SimpleNamespace(Response=_Response)
    sys.modules["app_config"] = types.SimpleNamespace(CONFIG=sample_data.CONFIG)
    sys.path.insert(0, str(WORKER))
    import app_backend
    return app_backend


async def _seed(app):
    data = sample_data.build()
    text = json.dumps(data, separators=(",", ":"))
    await app.BLOBS.put("dataset/current.json", text)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for sql, args in [
        ("INSERT INTO admins (user_id, added_at) VALUES (?, ?)", (DEMO_USER, now)),
        ("INSERT INTO dataset_versions (id, created_at, created_by, bytes, filings, data_date) "
         "VALUES ('sample', ?, ?, ?, ?, ?)", (now, DEMO_USER, len(text), len(data["f"]), data["meta"]["today"])),
        ("INSERT INTO recipients (email, daily, monthly, added_by, added_at) VALUES (?, 1, 1, ?, ?)",
         (sample_data.CONFIG["emailRecipients"][0], DEMO_USER, now)),
    ]:
        await app.DB.prepare(sql).bind(*args).run()
    return len(data["f"])


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--port", type=int, default=0, help="0 picks a free port")
    args = parser.parse_args()

    backend = _load_backend()
    db = _Database()
    app = types.SimpleNamespace(APP_ID=sample_data.CONFIG["appId"], identity={"userId": DEMO_USER},
                                DB=db, BLOBS=_Files(), jobs=_Jobs(db), effective=_Effective())
    loop = asyncio.new_event_loop()
    filings = loop.run_until_complete(_seed(app))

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
    print(json.dumps({"port": server.server_address[1], "filings": filings}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
