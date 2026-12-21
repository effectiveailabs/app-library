"""Authenticated /api/* routes for the reader and the MCP tools for the desk's agent."""
from urllib.parse import urlsplit

import serff as S
import store as D
from app_config import DOCS
from util import response


async def fetch(request, app):
    path = urlsplit(str(request.url)).path.rstrip("/")
    if request.method != "GET":
        return response({"error": "Not found"}, status=404)
    if path == "/api/health":
        return response({"ok": True, "appId": app.APP_ID, "userId": app.identity.get("userId")})
    if path == "/api/editions":
        return response(await D.list_editions(app))
    if path == "/api/runs":
        return response(await D.list_runs(app))
    if path == "/api/feedback":
        return response(await D.list_feedback(app))
    if path == "/api/tracking_config":
        return response(D.tracking_config())
    return response({"error": "Not found"}, status=404)


# --- MCP tools -----------------------------------------------------------------------------------

def _issue(args):
    value = args.get("issue_number")
    if not isinstance(value, int) or isinstance(value, bool) or value < 0:
        raise ValueError("issue_number must be a whole number, 0 or more")
    return value


def _read_doc(path):
    if not path:
        return {"docs": sorted(DOCS)}
    path = str(path).lstrip("/")
    if path not in DOCS:
        raise ValueError(f"No desk document {path!r}; call read_desk_doc with no path to list them")
    return {"path": path, "text": DOCS[path]}


async def call_tool(name, args, app, identity):
    args = args.to_py() if hasattr(args, "to_py") else (args or {})
    if name == "read_desk_doc":
        return _read_doc(args.get("path"))
    if name == "serff_sql":
        return await S.sql(app, args["query"])
    if name == "list_filing_files":
        return {"t": args["t"], "files": await S.list_files(app, args["t"])}
    if name == "read_filing_file":
        return await S.read_file(app, args["t"], args["path"], args.get("offset", 0), args.get("limit"))
    if name == "list_editions":
        return {"editions": [{k: v for k, v in e.items() if k != "content_md"} for e in await D.list_editions(app)]}
    if name == "get_edition":
        found = await D.get_edition(app, _issue(args))
        return found or {"error": f"No edition with issue number {args.get('issue_number')}"}
    if name == "save_draft_edition":
        title = str(args.get("title") or "").strip()
        content_md = str(args.get("content_md") or "")
        if not title or not content_md.strip():
            raise ValueError("title and content_md are required")
        return await D.save_draft_edition(app, _issue(args), title, content_md)
    if name == "set_edition_status":
        return await D.set_edition_status(app, _issue(args), str(args["status"]))
    if name == "list_runs":
        return {"runs": await D.list_runs(app, args.get("kind"))}
    if name == "record_run":
        stats = args.get("stats")
        return await D.record_run(
            app, str(args["session_id"]), str(args["window"]), args.get("status") or "running",
            args.get("session_url"), args.get("issue_number"), stats if isinstance(stats, dict) else None)
    if name == "list_feedback":
        return {"feedback": await D.list_feedback(app)}
    raise ValueError(f"Unknown tool: {name}")
