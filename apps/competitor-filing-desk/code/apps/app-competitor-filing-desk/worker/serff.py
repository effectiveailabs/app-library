"""Read-only SERFF access through the app's serff:view capability: SQL, and a filing's files."""
import asyncio
import re

from util import field, plain

TRACKING = re.compile(r"^[A-Z0-9]{2,8}-[A-Z0-9-]{3,24}$")
MAX_ROWS = 500
MAX_FILE_CHARS = 40_000


def _py(value):
    value = plain(value)
    if not isinstance(value, dict):
        return {k: field(value, k) for k in ("ok", "status", "body")}
    return value


async def command(app, command_id, args):
    """Run a read-only SERFF command, retrying dropped connections and busy answers."""
    res = {}
    for attempt in range(4):
        try:
            res = _py(await app.effective.post("/serff/command", {"commandId": command_id, "args": list(args)}))
        except (ConnectionError, OSError, TimeoutError):
            if attempt == 3:
                raise
            await asyncio.sleep(5 * (attempt + 1))
            continue
        if res.get("status") in (429, 502, 503, 504) and attempt < 3:
            await asyncio.sleep(5 * (attempt + 1))
            continue
        break
    if not res.get("ok"):
        body = res.get("body")
        detail = body.get("error") if isinstance(body, dict) else body
        raise RuntimeError(f"SERFF {command_id} failed ({res.get('status')}): {str(detail)[:300]}")
    return res.get("body") or {}


def _records(body):
    data = body.get("data") if isinstance(body, dict) else None
    if isinstance(data, dict) and isinstance(data.get("records"), list):
        return data["records"]
    if isinstance(body, dict) and isinstance(body.get("records"), list):
        return body["records"]
    raise RuntimeError("Unexpected SERFF SQL response shape")


def _text(body):
    if not isinstance(body, dict):
        return str(body or "")
    if isinstance(body.get("text"), str):
        return body["text"]
    data = body.get("data") or {}
    result = data.get("result") if isinstance(data, dict) else None
    return (result.get("stdout") or "") if isinstance(result, dict) else ""


async def sql(app, query):
    """Rows of one read-only SERFF SQL query, at most MAX_ROWS."""
    rows = [plain(r) for r in _records(await command(app, "serff.sql", [str(query)]))]
    return {"count": min(len(rows), MAX_ROWS), "truncated": len(rows) > MAX_ROWS, "rows": rows[:MAX_ROWS]}


def _check_tracking(t):
    if not TRACKING.match(t or ""):
        raise ValueError("Give a SERFF tracking number such as ABCD-123456789")


async def list_files(app, t):
    _check_tracking(t)
    return _text(await command(app, "serff.ls", ["-R", f"/serff/{t}"]))[:20_000]


async def read_file(app, t, path, offset=0, limit=MAX_FILE_CHARS):
    _check_tracking(t)
    if ".." in path or path.startswith("/"):
        raise ValueError("Use a path inside the filing, for example 'Supporting Document Attachments/Memo.txt'")
    text = _text(await command(app, "serff.cat", [f"/serff/{t}/{path}"]))
    limit = max(1000, min(int(limit or MAX_FILE_CHARS), MAX_FILE_CHARS))
    offset = max(0, int(offset or 0))
    return {"path": path, "totalChars": len(text), "offset": offset, "text": text[offset:offset + limit],
            "more": offset + limit < len(text)}
