"""Run the app's Python backend locally with synthetic sample documents.

    python3 demo/server.py [--port 0]

It serves the real routes in worker/app_backend.py on 127.0.0.1, with stand-ins for what the
Effective runtime provides: an in-memory SQLite database built from worker/migrations, in-memory
file storage, jobs that run at once, and an Effective client that answers every SERFF call with "not
available in the local demo". The sample documents (demo/sample_documents.py) are fictional forms,
uploaded through the app's own routes. Nothing leaves this computer and nothing is saved: stopping
the server discards everything. ui/scripts/demo.mjs starts it together with the interface
(`pnpm demo`). Needs PyMuPDF: pip install -r demo/requirements.txt
"""
import argparse
import asyncio
import base64
import json
import sqlite3
import sys
import types
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKER = HERE.parent / "worker"
sys.path.insert(0, str(HERE))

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


class _Jobs:
    """Runs a job at once, so the request that starts it answers when the job is done."""

    def __init__(self, backend, app):
        self._backend, self._app = backend, app

    async def send(self, name, payload, timeout_seconds=900):
        await self._backend.run_job(name, payload, self._app, self._app.identity)
        return "local-attempt"


def new_app(backend, user_id=DEMO_USER):
    app = types.SimpleNamespace(APP_ID="app-document-compare", identity={"userId": user_id},
                                DB=_Database(), BLOBS=_Files(), effective=_Effective())
    app.jobs = _Jobs(backend, app)
    return app


def load_backend():
    sys.modules["workers"] = types.SimpleNamespace(Response=_Response)
    sys.path.insert(0, str(WORKER))
    import app_backend
    return app_backend


async def call(backend, app, method, path, body=b""):
    """One request to the app's own routes."""
    if not isinstance(body, bytes):
        body = json.dumps(body).encode()
    return await backend.fetch(_Request(method, f"http://127.0.0.1{path}", body), app)


async def upload(backend, app, name_a, pdf_a, name_b, pdf_b, full_text=False):
    """Upload and compare two PDFs through the routes the interface uses. Returns the comparison's ID."""
    created = await call(backend, app, "POST", "/api/comparisons",
                         {"name_a": name_a, "name_b": name_b, "full_text": full_text})
    comparison_id = json.loads(created.body)["id"]
    for side, pdf in (("a", pdf_a), ("b", pdf_b)):
        await call(backend, app, "PUT", f"/api/comparisons/{comparison_id}/documents/{side}", base64.b64encode(pdf))
    await call(backend, app, "POST", f"/api/comparisons/{comparison_id}/start")
    return comparison_id


async def _seed(backend, app):
    """The sample comparisons, one with the analysis the agent would save."""
    import sample_documents as samples
    documents = samples.comparisons()
    for age, (name_a, pdf_a, name_b, pdf_b, full_text) in enumerate(reversed(documents)):
        comparison_id = await upload(backend, app, name_a, pdf_a, name_b, pdf_b, full_text)
        # Give the samples different ages, as a real list would have.
        when = datetime.now(timezone.utc) - timedelta(hours=1 + 26 * age)
        await app.DB.prepare("UPDATE comparisons SET created_at = ? WHERE id = ?").bind(
            when.isoformat(timespec="seconds"), comparison_id).run()
        if name_a == samples.ANALYSED:
            target = {"comparison_id": comparison_id}
            found = await backend.call_tool("get_changes", target, app, app.identity)
            for tool, args in samples.analysis(found["changes"]):
                await backend.call_tool(tool, {**target, **args}, app, app.identity)
    return len(documents)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--port", type=int, default=0, help="0 picks a free port")
    args = parser.parse_args()

    backend = load_backend()
    app = new_app(backend)
    loop = asyncio.new_event_loop()
    comparisons = loop.run_until_complete(_seed(backend, app))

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

        do_GET = do_POST = do_PUT = do_DELETE = _serve

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", args.port), Handler)
    # demo.mjs reads this line to find the port.
    print(json.dumps({"port": server.server_address[1], "comparisons": comparisons}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
