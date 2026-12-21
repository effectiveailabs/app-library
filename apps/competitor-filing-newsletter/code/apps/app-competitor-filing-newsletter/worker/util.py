"""Small helpers for values that cross the Worker's Python/JavaScript boundary."""
import json
from datetime import datetime, timezone

from workers import Response


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def plain(value):
    """Convert a JavaScript proxy to Python; plain Python values pass through."""
    try:
        convert = getattr(value, "to_py")
    except (AttributeError, KeyError):
        return value
    return convert() if callable(convert) else value


def field(obj, name):
    if isinstance(obj, dict):
        return obj.get(name)
    try:
        return getattr(obj, name)
    except (AttributeError, KeyError):
        try:
            return obj[name]
        except (KeyError, TypeError, IndexError):
            return None


def rows(result):
    """D1 rows as a list of dicts."""
    return [plain(r) for r in (plain(field(result, "results")) or [])]


def response(data, status=200):
    # Every answer is live state: never let a proxy or browser cache it.
    return Response(json.dumps(data, ensure_ascii=False), status=status,
                    headers={"content-type": "application/json", "cache-control": "no-store"})


async def json_body(request):
    try:
        body = json.loads(await request.text() or "null")
    except ValueError:
        return None
    return body if isinstance(body, dict) else None
