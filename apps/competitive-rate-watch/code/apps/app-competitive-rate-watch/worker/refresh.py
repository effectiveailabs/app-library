"""Refresh job, 0% filing readings, and publishing a refreshed dataset."""
import json
from datetime import date, datetime, timedelta, timezone

import pipeline as P
import roster as RO

DATASET_KEY = "dataset/current.json"
STAGED_KEY = "dataset/staged.json"
ZERO_KINDS = ["new_program", "factor_change", "discount_change", "fee_change", "rule_change",
              "forms_or_wording", "company_adoption", "unclear", "withdrawal", "no_change"]
MAX_FILE_CHARS = 40_000
FEED_DAYS = 60


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _plain(value):
    """Convert a JavaScript proxy to Python. Compute-job objects may raise KeyError on unknown attributes."""
    try:
        convert = getattr(value, "to_py")
    except (AttributeError, KeyError):
        return value
    return convert() if callable(convert) else value


def _field(obj, name):
    if isinstance(obj, dict):
        return obj.get(name)
    try:
        return getattr(obj, name)
    except (AttributeError, KeyError):
        try:
            return obj[name]
        except (KeyError, TypeError, IndexError):
            return None


def rows_of(result):
    """D1 rows from the Worker (JS proxy) or from a compute job (plain Python values)."""
    rows = _plain(_field(result, "results"))
    return [_plain(r) for r in (rows or [])]


def changes_of(result):
    meta = _plain(_field(result, "meta"))
    return (_field(meta, "changes") or 0) if meta is not None else 0


def _py(value):
    value = _plain(value)
    if not isinstance(value, dict):
        return {k: _field(value, k) for k in ("ok", "status", "body")}
    return value


async def serff(app, command_id, args):
    """Run a read-only SERFF command through the app's serff:view capability, retrying dropped connections."""
    import asyncio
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
    if isinstance(result, dict):
        return result.get("stdout") or ""
    return ""


async def sql(app, query):
    return _records(await serff(app, "serff.sql", [query]))


async def read_text(app, path):
    return _text(await serff(app, "serff.cat", [path]))


async def _blob_json(app, key):
    obj = await app.BLOBS.get(key)
    if not obj:
        return None
    try:
        reader = getattr(obj, "text")
    except (AttributeError, KeyError):
        return None
    return json.loads(await reader())


load_roster = RO.load_roster


async def _set_run(app, run_id, status, detail):
    await app.DB.prepare(
        "UPDATE refresh_runs SET status = ?, detail = ?, finished_at = ? WHERE id = ?"
    ).bind(status, json.dumps(detail), now(), run_id).run()


async def run_refresh(app, run_id, auto_publish=False):
    """Pull every roster filing from SERFF, rebuild the dataset, and stage it with a diff."""
    try:
        roster = await load_roster(app)
        where = P.where_for(roster)
        base = await sql(app, P.sql_base(where))
        fl_where = P.florida_for(roster)
        fl = await sql(app, P.sql_florida(fl_where)) if fl_where else []
        ext = {x["id"]: x for x in await sql(app, P.SQL_EXT.format(where=where))}
        flext = {x["id"]: x for x in await sql(app, P.SQL_EXT.format(where=fl_where))} if fl_where else {}
        rows, companies = P.build_rows(base, ext, fl, flext, roster)

        fl_text = {}
        for o in rows:
            if o[1] == "FL":
                fl_text[o[0]] = _text(await serff(app, "serff.grep", P.FL_GREP + [f"/serff/{o[0]}"]))
        filled = P.apply_florida(rows, fl_text)
        florida = P.classify_florida(rows, fl_text)

        gap_text = {}
        for o in rows:
            if P.needs_gap_check(o):
                gap_text[o[0]] = _text(await serff(app, "serff.grep", P.GAP_GREP + [f"/serff/{o[0]}/{o[0]}.txt"]))
        fixed = P.apply_date_gaps(rows, gap_text)
        P.finish(rows)

        # A job's file storage fails on a missing file rather than returning nothing, so read the
        # current dataset only once one has been published (each publish and upload is recorded).
        published = rows_of(await app.DB.prepare("SELECT count(*) AS n FROM dataset_versions").all())
        current = (await _blob_json(app, DATASET_KEY) if published and published[0]["n"] else None) or {
            "f": [], "z": {}, "meta": {}}
        today = date.today()
        # The change feed covers a rolling window; each person's read state marks what is new to them.
        staged = {
            "brands": [r["name"] for r in roster], "companies": companies, "f": rows, "z": dict(current.get("z") or {}),
            "meta": {"today": today.isoformat(), "since": (today - timedelta(days=FEED_DAYS)).isoformat(),
                     "cadence": "refreshed daily"},
        }
        await app.BLOBS.put(STAGED_KEY, json.dumps(staged, ensure_ascii=False, separators=(",", ":")))

        new_zero = [o for o in rows if P.is_zero_rate(o) and o[0] not in staged["z"]]
        descriptions = {}
        for i in range(0, len(new_zero), 50):
            ids = ",".join("'" + o[0].replace("'", "") + "'" for o in new_zero[i:i + 50])
            for d in await sql(app, P.SQL_DESCRIPTIONS.format(ids=ids)):
                descriptions[d["t"]] = d.get("de")
        pending = 0
        for o in new_zero:
            res = await app.DB.prepare(
                "INSERT OR IGNORE INTO zero_readings (t, status, brand, state, product, description, updated_at) "
                "VALUES (?, 'pending', ?, ?, ?, ?, ?)"
            ).bind(o[0], roster[o[2]]["name"], o[1], o[3], descriptions.get(o[0]) or "", now()).run()
            pending += 1 if changes_of(res) else 0

        change = P.diff(current.get("f") or [], rows)
        detail = {"filings": len(rows), "floridaFilled": filled, "florida": florida, "datesFixed": fixed,
                  "added": change["added"], "changed": change["changed"][:200],
                  "removed": change["removed"], "newZeroFilings": pending}
        if auto_publish:
            # A competitor-list change: show the new data now; 0% readings follow on the next daily run.
            result = await publish_staged(app)
            detail["autoPublished"] = result
            await _set_run(app, run_id, "published", detail)
        else:
            await _set_run(app, run_id, "staged", detail)
        return detail
    except Exception as error:  # record failures so a stalled run is visible
        import traceback
        trace = traceback.format_exc()[-1500:]
        await _set_run(app, run_id, "failed", {"error": f"{type(error).__name__}: {error}"[:300], "trace": trace})
        raise


async def pending_zero(app):
    return rows_of(await app.DB.prepare(
        "SELECT t, brand, state, product, description FROM zero_readings WHERE status = 'pending' ORDER BY t"
    ).all())


async def list_files(app, tracking):
    text = _text(await serff(app, "serff.ls", ["-R", f"/serff/{tracking}"]))
    return text[:20_000]


async def read_file(app, tracking, path, offset=0, limit=MAX_FILE_CHARS):
    if ".." in path or path.startswith("/"):
        raise ValueError("Use a path inside the filing, for example 'Supporting Document Attachments/Memo.txt'")
    text = await read_text(app, f"/serff/{tracking}/{path}")
    limit = max(1000, min(int(limit or MAX_FILE_CHARS), MAX_FILE_CHARS))
    offset = max(0, int(offset or 0))
    return {"path": path, "totalChars": len(text), "offset": offset, "text": text[offset:offset + limit],
            "more": offset + limit < len(text)}


def resolve_paths(listing, tracking):
    """File name -> path inside the filing, from `serff ls -R` output."""
    out, folder = {}, ""
    prefix = f"/serff/{tracking}"
    for line in listing.splitlines():
        line = line.rstrip()
        if line.startswith(prefix) and line.endswith(":"):
            folder = line[len(prefix):-1].strip("/")
        elif line and "." in line:
            out.setdefault(line, f"{folder}/{line}" if folder else line)
    return out


def _clip(s, n):
    s = " ".join(str(s or "").replace("—", ", ").split())
    return s[:n] if s else None


async def save_reading(app, args):
    """Check every quote against the filing's own text, keep the supported items, store the reading."""
    t = str(args.get("t") or "")
    rows = rows_of(await app.DB.prepare("SELECT t FROM zero_readings WHERE t = ?").bind(t).all())
    if not rows:
        raise ValueError(f"{t} is not waiting for a reading")
    kind = args.get("kind")
    if kind not in ZERO_KINDS:
        raise ValueError(f"kind must be one of {', '.join(ZERO_KINDS)}")
    sources = {}
    kept, dropped = [], []
    paths = None
    for item in (args.get("items") or [])[:6]:
        source = str(item.get("source") or "").strip().strip("/")
        if source and "/" not in source:
            # A bare file name: find which folder of the filing holds it.
            if paths is None:
                paths = resolve_paths(await list_files(app, t), t)
            source = paths.get(source, source)
        if source not in sources:
            try:
                sources[source] = await read_text(app, f"/serff/{t}/{source}") if source else ""
            except RuntimeError:
                sources[source] = ""
        if P.quote_found(item.get("quote"), sources[source]):
            kept.append([_clip(item.get("what"), 45), _clip(item.get("before"), 22), _clip(item.get("after"), 22),
                         _clip(item.get("note"), 90) or "", _clip(source.rsplit("/", 1)[-1].rsplit(".", 1)[0], 60)])
        else:
            dropped.append({"what": item.get("what"), "source": source,
                            "reason": "quote not found in that file" if sources[source] else "file could not be read"})
    headline = _clip(args.get("headline"), 120) or "The filing documents don't say what changed."
    if kind == "unclear":
        headline = "The filing documents don't say what changed."
    reading = [ZERO_KINDS.index(kind), headline, _clip(args.get("why_zero"), 110) or "", kept]
    await app.DB.prepare(
        "UPDATE zero_readings SET status = 'done', reading = ?, note = ?, updated_at = ? WHERE t = ?"
    ).bind(json.dumps(reading, ensure_ascii=False), json.dumps(dropped), now(), t).run()
    return {"t": t, "kept": len(kept), "dropped": dropped}


async def publish_staged(app):
    """Make the staged refresh current, with every finished 0% reading merged in."""
    staged = await _blob_json(app, STAGED_KEY)
    if not staged:
        raise ValueError("Nothing is staged; run a refresh first")
    done = rows_of(await app.DB.prepare(
        "SELECT t, reading FROM zero_readings WHERE status = 'done'"
    ).all())
    tracking = {o[0] for o in staged["f"]}
    for r in done:
        if r["t"] in tracking:
            staged["z"][r["t"]] = json.loads(r["reading"])
    text = json.dumps(staged, ensure_ascii=False, separators=(",", ":"))
    await app.BLOBS.put(DATASET_KEY, text)
    await app.BLOBS.delete(STAGED_KEY)
    still = rows_of(await app.DB.prepare("SELECT count(*) n FROM zero_readings WHERE status = 'pending'").all())
    return {"filings": len(staged["f"]), "zeroReadings": len(staged["z"]), "stillPending": still[0]["n"],
            "today": staged["meta"]["today"], "bytes": len(text)}
