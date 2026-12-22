"""Authenticated /api/* routes for the interface, the agent's MCP tools, and the compare job."""
import base64
import json
import re
from urllib.parse import parse_qs, urlsplit

from workers import Response

import serff
import store
import tools
from util import json_body, response

MAX_PDF_BYTES = 10 * 1024 * 1024
MAX_PDF_CHARS = 4 * ((MAX_PDF_BYTES + 2) // 3)
ROUTE = re.compile(r"^/api/comparisons/([0-9a-f-]{36})(/.*)?$")
PAGE = re.compile(r"^/pages/([ab])/(\d{1,4})$")


def _error(message, status):
    return response({"error": message}, status=status)


def _summary(row, user_id):
    hidden = ("created_by", "updated_at", "coverage_impact", "filing_context")
    return {**{k: v for k, v in row.items() if k not in hidden}, "can_delete": row["created_by"] == user_id}


async def fetch(request, app):
    url = urlsplit(str(request.url))
    path, method, user_id = url.path.rstrip("/"), request.method, app.identity.get("userId")
    if path == "/api/health" and method == "GET":
        return response({"ok": True})
    if path == "/api/comparisons" and method == "GET":
        return response({"comparisons": [_summary(row, user_id) for row in await store.list_all(app)]})
    if path == "/api/comparisons" and method == "POST":
        return await _create(request, app, user_id)

    match = ROUTE.match(path)
    row = await store.get_row(app, match[1]) if match else None
    # Nobody but its uploader sees a comparison before both files are in.
    if not row or (row["status"] == "uploading" and row["created_by"] != user_id):
        return _error("Not found", 404)
    rest = match[2] or ""
    if method == "GET" and not rest:
        return await _read(app, row, user_id)
    page = PAGE.match(rest)
    if method == "GET" and page:
        clean = parse_qs(url.query).get("clean", ["0"])[0] == "1"
        return await _page_image(app, row, page[1], int(page[2]), clean)
    # Everything below changes the comparison: only the person who made it may.
    if method == "DELETE" and not rest:
        if row["created_by"] != user_id:
            return _error("Only the person who made this comparison can delete it.", 403)
        await store.delete(app, row)
        return response({"ok": True})
    if row["status"] == "uploading":
        if method == "PUT" and rest in ("/documents/a", "/documents/b"):
            return await _upload(request, app, row, rest[-1])
        if method == "POST" and rest == "/start":
            return await _start(app, row)
    return _error("Not found", 404)


async def _create(request, app, user_id):
    body = await json_body(request) or {}
    names = [str(body.get(key) or "").strip()[:200] for key in ("name_a", "name_b")]
    if not all(names):
        return _error("name_a and name_b are required", 400)
    await store.delete_abandoned_uploads(app, user_id)
    return response({"id": await store.create(app, user_id, *names, body.get("full_text") is True)}, status=201)


async def _upload(request, app, row, side):
    # The body is the PDF as base64 text, which is also how it is stored: a job's file storage holds
    # text only. The two files come in separate requests to stay within the Worker's memory.
    name = row[f"doc_{side}_name"]
    text = await request.text()
    if len(text) > MAX_PDF_CHARS:
        return _error(f"{name} is larger than {MAX_PDF_BYTES // (1024 * 1024)} MB.", 413)
    try:
        is_pdf = b"%PDF-" in base64.b64decode(text[:1368], validate=True)
    except ValueError:
        is_pdf = False
    if not is_pdf:
        return _error(f"{name} is not a PDF.", 400)
    await store.put_text(app, store.document_key(row["id"], side), text)
    return response({"ok": True})


async def _start(app, row):
    if await store.start(app, row["id"]):
        try:
            await app.jobs.send("compare", {"comparisonId": row["id"]})
        except Exception:
            await store.fail(app, row["id"], "The comparison could not be started. Upload the documents again.")
            raise
    return response({"id": row["id"], "status": "processing"}, status=202)


async def _read(app, row, user_id):
    diff_data = await store.load_diff(app, row["id"]) if row["status"] == "complete" else None
    return response({**_summary(row, user_id), "diff_data": diff_data,
                     **{key: json.loads(row[key]) if row[key] else None for key in ("coverage_impact", "filing_context")}})


async def _page_image(app, row, side, page, clean):
    if row["status"] != "complete" or page >= row[f"page_count_{side}"]:
        return _error("Not found", 404)
    text = None if clean else await store.get_text(app, store.page_key(row["id"], side, page, clean=False))
    if text is None:  # a page without changes has only the plain image
        text = await store.get_text(app, store.page_key(row["id"], side, page, clean=True))
    if text is None:
        return _error("Not found", 404)
    return Response(base64.b64decode(text), status=200,
                    headers={"content-type": "image/png", "cache-control": "private, no-store"})


async def call_tool(name, args, app, identity):
    args = args.to_py() if hasattr(args, "to_py") else (args or {})
    if name == "serff_sql":
        return await serff.sql(app, args["query"])
    if name == "list_filing_files":
        return {"t": args["t"], "files": await serff.list_files(app, args["t"])}
    if name == "read_filing_file":
        return await serff.read_file(app, args["t"], args["path"], args.get("offset", 0), args.get("limit"))
    return await tools.call(name, args, app, identity.get("userId"))


async def run_job(name, payload, app, identity):
    if name != "compare":
        raise ValueError(f"Unknown job: {name}")
    import compare_job
    await compare_job.run(app, payload["comparisonId"])
