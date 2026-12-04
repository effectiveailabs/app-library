import json
import secrets
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlsplit

from workers import Response

import refresh as R
import roster as RO
import team as T
from app_config import CONFIG
from notify import (APP_URL, announce, events, instant_email, instant_matches, key, monthly_changes,
                    monthly_email, prune)
from recipients import ALLOWED

DATASET_KEY = "dataset/current.json"
MAX_PART_CHARS = 400_000
MAX_DATASET_BYTES = 20_000_000
PREF_KEYS = {"seen", "hint", "email"}


def _json(data, status=200):
    # Every API answer is live state (refresh status, lists): never let a proxy or browser cache it.
    return Response(json.dumps(data), status=status,
                    headers={"content-type": "application/json", "cache-control": "no-store"})


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _rows(result):
    rows = result.results.to_py()
    return rows or []


async def _json_body(request):
    try:
        return json.loads(await request.text())
    except ValueError:
        return None


async def _admin_ids(app):
    return {r["user_id"] for r in _rows(await app.DB.prepare("SELECT user_id FROM admins").all())}


async def _read_dataset(app):
    # R2 returns JavaScript null for a missing key; treat anything without text() as missing.
    obj = await app.BLOBS.get(DATASET_KEY)
    if not obj or not hasattr(obj, "text"):
        return None
    return await obj.text()


async def _setting(app, key, default=None):
    rows = _rows(await app.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(key).all())
    return rows[0]["value"] if rows else default


async def _set_setting(app, key, value):
    await app.DB.prepare(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).bind(key, str(value)).run()


async def _send_email(app, to, mail):
    result = await app.effective.post("/emails/send", {
        "template": "custom",
        "to": to,
        "subject": mail["subject"],
        # The platform lets an app send only data.body with the custom template, so the heading and
        # the link to the app live in the markdown.
        "data": {"body": f"## {mail['heading']}\n\n{mail['body']}\n\n[Open {CONFIG['title']}]({APP_URL})"},
    })
    if hasattr(result, "to_py"):
        result = result.to_py()
    if result.get("ok"):
        return True, ""
    body = result.get("body")
    detail = body.get("error") if isinstance(body, dict) else body
    return False, f"{result.get('status')}: {str(detail)[:300]}"


async def _org_emails(app):
    """userId -> email from the workspace's member list (users:view); empty if unavailable."""
    try:
        res = await app.effective.get("/users/org-members")
        res = res.to_py() if hasattr(res, "to_py") else res
    except Exception:
        return {}
    body = res.get("body") if isinstance(res, dict) and res.get("ok") else None
    members = body.get("members") or body.get("users") or body.get("data") if isinstance(body, dict) else body
    out = {}
    for m in members or []:
        if isinstance(m, dict) and m.get("email"):
            out[str(m.get("id") or m.get("userId") or "")] = str(m["email"]).lower()
    return out


async def _notify(app, body):
    status, payload = await _notify_core(app, body)
    return _json(payload, status=status)


async def _known(app):
    try:
        return json.loads(await _setting(app, "announced", "") or "null")
    except ValueError:
        return None


async def _notify_core(app, body):
    kind = body.get("kind")
    if kind not in ("monthly", "instant"):
        return 400, {"error": "kind must be monthly or instant"}
    dry = bool(body.get("dryRun"))
    text = await _read_dataset(app)
    if not text:
        return 404, {"error": "No data loaded yet"}
    # Hidden competitors leave emails too, not just the screens.
    data = T.visible_dataset(json.loads(text), await T.load_roster(app))
    end = str(body.get("end") or (data.get("meta") or {}).get("today") or "")
    if not end:
        return 400, {"error": "The data has no date"}
    day0 = date.fromisoformat(end)
    # Look back over the whole feed window (and a month more for the monthly email): late SERFF postings
    # count as new on the day they first show up, via the announced list.
    evts = events(data, (day0 - timedelta(days=R.FEED_DAYS + 31)).isoformat(), end)
    known = await _known(app)
    if known is None:
        # First run: everything on file is already known; only later changes are announced.
        _, known = announce(evts, {}, end, seed=True)
        new = []
    else:
        new, known = announce(evts, known, end)
    known = prune(known, (day0 - timedelta(days=400)).isoformat())
    last_monthly = str(body.get("start") or await _setting(app, "last_monthly", "")
                       or (day0 - timedelta(days=31)).isoformat())
    monthly = monthly_changes(evts, known, last_monthly, end)

    retry_since = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat(timespec="seconds")
    report = []
    for person in await T.list_recipients(app):
        email = person["email"]
        if email not in ALLOWED:
            report.append({"to": email, "status": "skipped", "detail": "email not on the allowed list"})
            continue
        if kind == "monthly":
            if not person["monthly"]:
                continue
            # Each person's monthly window moves on only once their summary got through, so a failed
            # summary goes out again (with anything newer) on the next monthly send.
            start = str(body.get("start") or await _setting(app, f"last_monthly:{email}", "") or last_monthly)
            changes = monthly_changes(evts, known, start, end)
            if not changes:
                continue
            mail, items = monthly_email({}, changes, start, end), [key(e) for e in changes]
        else:
            if not person["daily"]:
                continue
            log = _rows(await app.DB.prepare(
                "SELECT items, status FROM sent_log WHERE user_id = ? AND kind = 'instant' AND sent_at >= ?"
            ).bind(email, retry_since).all())
            done = {r["items"] for r in log if r["status"] == "sent"}
            # Changes whose email failed in the last week go out again, until one gets through.
            wanted = {key(e) for e in new} | {r["items"] for r in log if r["status"] == "failed"}
            hits = [h for h in instant_matches({}, evts) if key(h) in wanted and key(h) not in done]
            if not hits:
                continue
            mail, items = instant_email(hits), [key(h) for h in hits]
        to, subject = email, mail["subject"]
        entry = {"to": to, "subject": subject, "items": len(items)}
        if dry:
            report.append({**entry, "status": "dry run", "body": mail["body"][:1500]})
            continue
        ok, detail = await _send_email(app, to, {**mail, "subject": subject})
        status = "sent" if ok else "failed"
        report.append({**entry, "status": status, "detail": detail})
        if kind == "monthly":
            await _set_setting(app, f"last_monthly:{email}", end if ok else start)
        log_items = items if kind == "instant" else [",".join(items)[:2000]]
        for item in log_items:
            await app.DB.prepare(
                "INSERT INTO sent_log (kind, user_id, to_addr, subject, items, status, detail, sent_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            ).bind(kind, email, to, subject, item, status, detail, _now()).run()
    if not dry:
        await _set_setting(app, "announced", json.dumps(known, separators=(",", ":")))
        await _set_setting(app, f"last_{kind}", end)
    return 200, {"ok": True, "kind": kind, "end": end, "newChanges": len(new),
                 "monthlyChanges": len(monthly) if kind == "monthly" else None, "emails": report}


async def _get_prefs(app, user_id):
    rows = _rows(await app.DB.prepare("SELECT prefs FROM prefs WHERE user_id = ?").bind(user_id).all())
    if not rows:
        return {}
    try:
        return json.loads(rows[0]["prefs"])
    except ValueError:
        return {}


async def _put_prefs(app, user_id, incoming):
    current = await _get_prefs(app, user_id)
    current.update({k: v for k, v in incoming.items() if k in PREF_KEYS})
    text = json.dumps(current)
    if len(text) > 200_000:
        return None
    await app.DB.prepare(
        "INSERT INTO prefs (user_id, prefs, updated_at) VALUES (?, ?, ?) "
        "ON CONFLICT(user_id) DO UPDATE SET prefs = excluded.prefs, updated_at = excluded.updated_at"
    ).bind(user_id, text, _now()).run()
    return current


async def _upload_part(app, user_id, body):
    upload_id = str(body.get("uploadId") or "")
    idx = body.get("index")
    total = body.get("total")
    part = body.get("text")
    if not upload_id or len(upload_id) > 64 or not isinstance(idx, int) or not isinstance(total, int):
        return _json({"error": "uploadId, index and total are required"}, status=400)
    if not isinstance(part, str) or len(part) > MAX_PART_CHARS or not 1 <= total <= 100 or not 0 <= idx < total:
        return _json({"error": "Invalid part"}, status=400)
    await app.DB.prepare(
        "INSERT OR REPLACE INTO dataset_parts (upload_id, idx, body) VALUES (?, ?, ?)"
    ).bind(upload_id, idx, part).run()
    rows = _rows(await app.DB.prepare(
        "SELECT idx, body FROM dataset_parts WHERE upload_id = ? ORDER BY idx"
    ).bind(upload_id).all())
    if len(rows) < total:
        return _json({"ok": True, "received": len(rows), "total": total})
    text = "".join(r["body"] for r in rows)
    if len(text) > MAX_DATASET_BYTES:
        return _json({"error": "Dataset too large"}, status=413)
    try:
        data = json.loads(text)
    except ValueError:
        return _json({"error": "Dataset is not valid JSON"}, status=400)
    if not isinstance(data, dict) or not isinstance(data.get("f"), list) or not isinstance(data.get("brands"), list):
        return _json({"error": "Dataset is missing brands or filings"}, status=400)
    await app.BLOBS.put(DATASET_KEY, text)
    meta = data.get("meta") or {}
    await app.DB.prepare(
        "INSERT OR REPLACE INTO dataset_versions (id, created_at, created_by, bytes, filings, data_date) "
        "VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(upload_id, _now(), user_id, len(text), len(data["f"]), str(meta.get("today") or "")).run()
    await app.DB.prepare("DELETE FROM dataset_parts WHERE upload_id = ?").bind(upload_id).run()
    return _json({"ok": True, "stored": True, "filings": len(data["f"]), "bytes": len(text)})


async def fetch(request, app):
    path = urlsplit(str(request.url)).path
    method = request.method
    user_id = app.identity.get("userId")

    if path == "/api/health" and method == "GET":
        return _json({"ok": True, "appId": app.APP_ID, "userId": user_id})

    if path == "/api/dataset" and method == "GET":
        await _rerun_after_roster_change(app, user_id)
        text = await _read_dataset(app)
        if not text:
            return _json({"error": "No data loaded yet"}, status=404)
        # The interface takes names, years, links and wording from the config sent with the data.
        data = T.visible_dataset(json.loads(text), await T.load_roster(app))
        text = json.dumps({**data, "config": RO.public_config()}, ensure_ascii=False, separators=(",", ":"))
        return Response(text, headers={"content-type": "application/json", "cache-control": "no-store"})

    if path == "/api/recipients" and method == "GET":
        return _json({"recipients": await T.list_recipients(app), "allowed": sorted(ALLOWED)})

    if path in ("/api/recipients", "/api/recipients/remove") and method == "POST":
        body = await _json_body(request)
        if not isinstance(body, dict):
            return _json({"error": "Expected a JSON object"}, status=400)
        if path.endswith("/remove"):
            status, payload = await T.remove_recipient(app, body)
        else:
            status, payload = await T.save_recipient(app, user_id, body)
        return _json(payload, status=status)

    if path == "/api/roster" and method == "GET":
        return _json({"roster": T.public_roster(await T.load_roster(app))})

    if path == "/api/roster" and method == "POST":
        body = await _json_body(request)
        if not isinstance(body, dict):
            return _json({"error": "Expected a JSON object"}, status=400)
        status, payload, needs_refresh = await T.change_roster(app, user_id, body)
        if status == 200 and body.get("action") == "show":
            # A competitor shown again: its filings are not news.
            await _mark_known(app)
        if needs_refresh:
            run = await _latest_run(app)
            if not run or run["status"] != "running":
                await _start_refresh(app, user_id, auto_publish=True)
            else:
                # The running refresh read the competitor list when it began; refresh again after it.
                await _set_setting(app, "roster_rerun", "1")
            payload["refreshStarted"] = True
        return _json(payload, status=status)

    if path == "/api/companies" and method == "GET":
        from urllib.parse import parse_qs
        q = (parse_qs(urlsplit(str(request.url)).query).get("q") or [""])[0]
        status, payload = await T.search_companies(app, R.sql, q)
        return _json(payload, status=status)

    if path == "/api/prefs" and method == "GET":
        return _json({"prefs": await _get_prefs(app, user_id)})

    if path == "/api/prefs" and method == "PUT":
        body = await _json_body(request)
        if not isinstance(body, dict):
            return _json({"error": "Expected a JSON object"}, status=400)
        if await _put_prefs(app, user_id, body) is None:
            return _json({"error": "Settings too large"}, status=413)
        return _json({"ok": True})

    if path == "/api/admin/status" and method == "GET":
        if user_id not in await _admin_ids(app):
            return _json({"admin": False})
        await _rerun_after_roster_change(app, user_id)
        versions = _rows(await app.DB.prepare(
            "SELECT id, created_at, bytes, filings, data_date FROM dataset_versions ORDER BY created_at DESC LIMIT 5"
        ).all())
        sent = _rows(await app.DB.prepare(
            "SELECT kind, to_addr, subject, status, detail, sent_at FROM sent_log ORDER BY id DESC LIMIT 10"
        ).all())
        return _json({
            "admin": True, "versions": versions, "review": await _setting(app, "review", "1") == "1",
            "refresh": await _latest_run(app), "pendingZero": len(await R.pending_zero(app)),
            "lastMonthly": await _setting(app, "last_monthly"), "lastInstant": await _setting(app, "last_instant"),
            "recentEmails": sent,
        })

    if path == "/api/admin/claim" and method == "POST":
        # Bootstrap: the first caller becomes the dataset admin; later callers are refused.
        admins = await _admin_ids(app)
        if admins:
            if user_id in admins:
                return _json({"ok": True, "admin": True})
            return _json({"error": "An admin already exists"}, status=403)
        await app.DB.prepare("INSERT INTO admins (user_id, added_at) VALUES (?, ?)").bind(user_id, _now()).run()
        return _json({"ok": True, "admin": True})

    if path == "/api/admin/dataset" and method == "POST":
        if user_id not in await _admin_ids(app):
            return _json({"error": "Only a dataset admin can replace the data"}, status=403)
        body = await _json_body(request)
        if not isinstance(body, dict):
            return _json({"error": "Expected a JSON object"}, status=400)
        return await _upload_part(app, user_id, body)

    if path == "/api/admin/notify" and method == "POST":
        if user_id not in await _admin_ids(app):
            return _json({"error": "Only a dataset admin can send alerts"}, status=403)
        body = await _json_body(request)
        return await _notify(app, body if isinstance(body, dict) else {})

    if path == "/api/admin/settings" and method == "POST":
        if user_id not in await _admin_ids(app):
            return _json({"error": "Only a dataset admin can change settings"}, status=403)
        body = await _json_body(request)
        if not isinstance(body, dict):
            return _json({"error": "Expected a JSON object"}, status=400)
        changed = {}
        for name in ("review",):
            if isinstance(body.get(name), bool):
                await _set_setting(app, name, "1" if body[name] else "0")
                changed[name] = body[name]
        for name in ("last_instant", "last_monthly"):
            value = body.get(name)
            if isinstance(value, str) and len(value) == 10 and value[4] == "-" and value[7] == "-":
                await _set_setting(app, name, value)
                changed[name] = value
        return _json({"ok": True, "changed": changed})

    if path == "/api/admin/refresh" and method == "POST":
        if user_id not in await _admin_ids(app):
            return _json({"error": "Only a dataset admin can run a refresh"}, status=403)
        return _json(await _start_refresh(app, user_id))

    if path == "/api/admin/refresh/publish" and method == "POST":
        if user_id not in await _admin_ids(app):
            return _json({"error": "Only a dataset admin can publish a refresh"}, status=403)
        body = await _json_body(request)
        send = (body or {}).get("send", "none") if isinstance(body, dict) else "none"
        status, payload = await _publish(app, user_id, send)
        return _json(payload, status=status)

    return _json({"error": "Not found"}, status=404)


async def _latest_run(app):
    rows = _rows(await app.DB.prepare(
        "SELECT id, started_at, finished_at, status, detail FROM refresh_runs ORDER BY started_at DESC LIMIT 1"
    ).all())
    if not rows:
        return None
    run = rows[0]
    run["detail"] = json.loads(run["detail"]) if run.get("detail") else None
    return run


async def _rerun_after_roster_change(app, user_id):
    """Start the refresh owed to a competitor list change made while another refresh was running.
    A refresh job cannot start jobs itself, so the next request after it ends does."""
    if await _setting(app, "roster_rerun", "0") != "1":
        return
    run = await _latest_run(app)
    if run and run["status"] == "running":
        return
    # Claim the rerun in one statement: of two requests arriving together, only one starts it.
    claimed = _rows(await app.DB.prepare(
        "UPDATE settings SET value = '0' WHERE key = 'roster_rerun' AND value = '1' RETURNING key"
    ).all())
    if claimed:
        await _start_refresh(app, user_id, auto_publish=True)


async def _start_refresh(app, user_id, auto_publish=False):
    # The suffix keeps two refreshes started in the same second apart.
    run_id = "run-" + _now().replace(":", "").replace("-", "") + "-" + secrets.token_hex(3)
    await app.DB.prepare(
        "INSERT INTO refresh_runs (id, started_at, status, started_by) VALUES (?, ?, 'running', ?)"
    ).bind(run_id, _now(), user_id).run()
    attempt = await app.jobs.send("refresh", {"runId": run_id, "autoPublish": auto_publish}, timeout_seconds=3600)
    return {"ok": True, "runId": run_id, "attempt": str(attempt)}


SEND_MODES = ("none", "instant", "monthly")


async def _publish(app, user_id, send):
    if send not in SEND_MODES:
        return 400, {"error": "send must be none, instant or monthly"}
    # A refresh held for review keeps the send mode the agent asked for (the monthly run's summary),
    # so approving it from the admin panel does not drop the monthly email.
    held = await _setting(app, "held_send", "none")
    if held in SEND_MODES and SEND_MODES.index(held) > SEND_MODES.index(send):
        send = held
    result = await R.publish_staged(app)
    await _set_setting(app, "held_send", "none")
    await app.DB.prepare(
        "INSERT OR REPLACE INTO dataset_versions (id, created_at, created_by, bytes, filings, data_date) "
        "VALUES (?, ?, ?, ?, ?, ?)"
    ).bind("refresh-" + _now(), _now(), user_id, result["bytes"], result["filings"], result["today"]).run()
    await app.DB.prepare(
        "UPDATE refresh_runs SET status = 'published' WHERE status IN ('staged', 'awaiting review')"
    ).run()
    if send == "none":
        return 200, {"ok": True, "published": result}
    # The monthly run replaces the daily one on the 1st, so it sends that day's daily email first.
    out = {"ok": True, "published": result}
    for kind in (["instant", "monthly"] if send == "monthly" else ["instant"]):
        status, sent = await _notify_core(app, {"kind": kind})
        out[kind] = sent if status == 200 else {"error": sent}
        failed = [e for e in (sent.get("emails") or []) if e.get("status") == "failed"] if status == 200 else [sent]
        if failed:
            await _alert_admins(app, f"{len(failed)} {kind} email(s) failed", json.dumps(failed)[:1500])
    return 200, out


async def _alert_admins(app, problem, detail):
    """Tell the dataset admins when an unattended run goes wrong, so a silent failure can't last."""
    members = await _org_emails(app)
    sent_to = []
    for admin_id in await _admin_ids(app):
        email = str((await _get_prefs(app, admin_id)).get("email") or members.get(str(admin_id)) or "").lower()
        if email in ALLOWED:
            await _send_email(app, email, {
                "subject": f"{CONFIG['title']} needs a look: {problem}",
                "heading": "A scheduled run needs a look",
                "body": f"{problem}.\n\n```\n{detail}\n```\n\nOpen the app and use the Admin button to run the refresh again.",
            })
            sent_to.append(email)
    return sent_to


async def run_job(name, payload, app, identity):
    if name != "refresh":
        raise ValueError(f"Unknown job: {name}")
    try:
        await R.run_refresh(app, payload["runId"], bool(payload.get("autoPublish")))
    except Exception as error:
        await _alert_admins(app, "the data refresh failed", f"{type(error).__name__}: {error}"[:600])
        raise
    if payload.get("autoPublish"):
        # A competitor-list change: the new competitor's existing filings are not news, so mark them known.
        await _mark_known(app)


async def _mark_known(app):
    text = await _read_dataset(app)
    known = await _known(app)
    if not text or known is None:
        return
    data = T.visible_dataset(json.loads(text), await T.load_roster(app))
    end = (data.get("meta") or {}).get("today")
    if end:
        evts = events(data, (date.fromisoformat(end) - timedelta(days=R.FEED_DAYS + 31)).isoformat(), end)
        _, known = announce(evts, known, end, seed=True)
        await _set_setting(app, "announced", json.dumps(known, separators=(",", ":")))


TOOL_ADMIN = {"start_refresh", "list_pending_zero_filings", "list_filing_files", "read_filing_file",
              "save_zero_reading", "publish_refresh"}


async def call_tool(name, args, app, identity):
    user_id = identity.get("userId")
    args = args.to_py() if hasattr(args, "to_py") else (args or {})
    if name in TOOL_ADMIN and user_id not in await _admin_ids(app):
        return {"error": f"Only a {CONFIG['title']} dataset admin can use this tool"}
    if name == "refresh_status":
        return {"refresh": await _latest_run(app), "pendingZero": len(await R.pending_zero(app)),
                "review": await _setting(app, "review", "1") == "1"}
    if name == "start_refresh":
        return await _start_refresh(app, user_id)
    if name == "list_pending_zero_filings":
        pending = await R.pending_zero(app)
        return {"count": len(pending), "filings": pending[:25]}
    if name == "list_filing_files":
        return {"t": args["t"], "files": await R.list_files(app, args["t"])}
    if name == "read_filing_file":
        return await R.read_file(app, args["t"], args["path"], args.get("offset", 0), args.get("limit"))
    if name == "save_zero_reading":
        return await R.save_reading(app, args)
    if name == "publish_refresh":
        run = await _latest_run(app)
        if not run or run["status"] not in ("staged", "awaiting review"):
            return {"error": "Nothing is staged to publish", "refresh": run}
        if await _setting(app, "review", "1") == "1":
            send = args.get("send", "none")
            if send not in SEND_MODES:
                return {"error": "send must be none, instant or monthly"}
            held = await _setting(app, "held_send", "none")
            if held not in SEND_MODES or SEND_MODES.index(send) > SEND_MODES.index(held):
                await _set_setting(app, "held_send", send)
            await app.DB.prepare("UPDATE refresh_runs SET status = 'awaiting review' WHERE id = ?").bind(run["id"]).run()
            return {"ok": True, "awaitingReview": True,
                    "message": "Staged for review. A dataset admin publishes it from the app."}
        status, payload = await _publish(app, user_id, args.get("send", "none"))
        return payload
    raise ValueError(f"Unknown tool: {name}")
