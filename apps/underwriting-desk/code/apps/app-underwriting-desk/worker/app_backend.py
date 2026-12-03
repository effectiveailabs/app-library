import json
import re

from workers import Response
from workers import fetch as http_fetch

# The desk's writes that the API takes only with an Idempotency-Key header. The
# platform's own /api/v2 passthrough sends the JSON body and nothing else, so the
# UI sends these writes here, and this sends them on with the key. Reads, uploads
# and every other call go straight through the passthrough.
WRITES = (
    re.compile(r"/api/v2/insurance/underwriting/submissions"),
    re.compile(
        r"/api/v2/insurance/underwriting/submissions/[^/?#]+/"
        r"(values|decline|quotes|bind|extractions)"
    ),
    re.compile(
        r"/api/v2/insurance/underwriting/submissions/[^/?#]+/extractions/[^/?#]+/"
        r"(accept|dismiss|reopen)"
    ),
    re.compile(r"/api/v2/rsl/[^/?#]+/logs/[^/?#]+/commands"),
)
KEY = re.compile(r"[A-Za-z0-9-]{8,128}")


async def _write(request, app):
    try:
        payload = json.loads(await request.text())
    except Exception:
        return Response.json({"message": "The write must be JSON"}, status=400)
    path = payload.get("path") if isinstance(payload, dict) else None
    key = payload.get("idempotencyKey") if isinstance(payload, dict) else None
    # Only the exact paths the desk writes: no encoded characters, dot segments or controls,
    # which a fetch could turn into a different route.
    if (
        not isinstance(path, str)
        or any(part in (".", "..") for part in path.split("/"))
        or ".." in path
        or "%" in path
        or any(ord(c) < 0x21 or c == "\\" for c in path)
        or not any(p.fullmatch(path) for p in WRITES)
    ):
        return Response.json({"message": "Not a write this desk makes"}, status=400)
    if not isinstance(key, str) or not KEY.fullmatch(key):
        return Response.json({"message": "An idempotency key is required"}, status=400)

    # The same delegation the platform's own app.effective calls use: the outbound
    # boundary swaps this for the signed-in user's delegated token, and keeps every
    # other header, the Idempotency-Key among them.
    effective = app.effective
    base = effective._base_url.removesuffix("/api/v1")
    headers = {
        "content-type": "application/json",
        "idempotency-key": key,
        "x-effective-app-platform-request": "1",
    }
    if getattr(effective, "_local_actor_token", None):
        headers["x-effective-app-local-actor-token"] = effective._local_actor_token
    result = await http_fetch(
        base + path,
        method="POST",
        headers=headers,
        body=json.dumps(payload.get("body") or {}),
    )
    headers = {
        "content-type": result.headers.get("content-type") or "application/json",
        "cache-control": "no-store",
    }
    # The UI waits this long before retrying a 429.
    if result.headers.get("retry-after"):
        headers["retry-after"] = result.headers.get("retry-after")
    return Response(await result.text(), status=result.status, headers=headers)


async def fetch(request, app):
    """Handle authenticated requests under /api/*.

    `app.identity` is the verified Effective user identity. `app.DB` and
    `app.BLOBS` are dedicated to this app; no Cloudflare credential is exposed.
    """
    url = str(request.url)
    path = "/" + url.split("/", 3)[3].split("?", 1)[0]

    if path == "/api/health" and request.method == "GET":
        return Response.json(
            {
                "ok": True,
                "appId": app.APP_ID,
                "userId": app.identity.get("userId"),
            }
        )

    if path == "/api/desk/write" and request.method == "POST":
        return await _write(request, app)

    return Response.json({"error": "Not found"}, status=404)

