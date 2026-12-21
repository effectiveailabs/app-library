"""The desk's archive in the app's D1 database: editions, the producer's runs, and reader feedback."""
import json

from app_config import CONFIG
from util import now, rows

EDITION_COLUMNS = "id, issue_number, title, status, content_md, html_artifact_id, cb_path, sent_at, created_at"
RUN_STATUSES = ("running", "succeeded", "failed")


# --- Editions ------------------------------------------------------------------------------------

async def list_editions(app):
    """Every edition, newest issue first, as the reader shows them."""
    return rows(await app.DB.prepare(
        f"SELECT {EDITION_COLUMNS} FROM editions ORDER BY issue_number DESC").all())


async def get_edition(app, issue_number):
    found = rows(await app.DB.prepare(
        f"SELECT {EDITION_COLUMNS} FROM editions WHERE issue_number = ?").bind(int(issue_number)).all())
    return found[0] if found else None


async def save_draft_edition(app, issue_number, title, content_md):
    """Write one issue's complete Markdown as a draft, idempotently: the same issue number updates it."""
    await app.DB.prepare(
        "INSERT INTO editions (issue_number, title, status, content_md, created_at) VALUES (?, ?, 'draft', ?, ?) "
        "ON CONFLICT(issue_number) DO UPDATE SET title = excluded.title, content_md = excluded.content_md, "
        "status = 'draft'"
    ).bind(int(issue_number), title, content_md, now()).run()
    return await get_edition(app, issue_number)


async def set_edition_status(app, issue_number, status):
    """Publish one issue, or return it to draft."""
    if status not in ("draft", "published"):
        raise ValueError("status must be draft or published")
    if not await get_edition(app, issue_number):
        raise ValueError(f"No edition with issue number {issue_number}")
    await app.DB.prepare("UPDATE editions SET status = ? WHERE issue_number = ?").bind(status, issue_number).run()
    return await get_edition(app, issue_number)


# --- Runs ----------------------------------------------------------------------------------------

def _run(row):
    try:
        stats = json.loads(row.get("stats") or "{}")
    except ValueError:
        stats = {}
    return {**row, "stats": stats if isinstance(stats, dict) else {}}


async def list_runs(app, kind=None):
    if kind:
        found = await app.DB.prepare("SELECT * FROM runs WHERE kind = ? ORDER BY started_at DESC, id DESC").bind(
            kind).all()
    else:
        found = await app.DB.prepare("SELECT * FROM runs ORDER BY started_at DESC, id DESC").all()
    return [_run(r) for r in rows(found)]


async def record_run(app, session_id, window, status="running", session_url=None, issue_number=None, stats=None):
    """Create or recover the weekly run for one session and window, then update it.

    One session and window keep one run: a retry finds the run it started and updates it.
    """
    if status not in RUN_STATUSES:
        raise ValueError(f"status must be one of {', '.join(RUN_STATUSES)}")
    edition_id = None
    if issue_number is not None:
        edition = await get_edition(app, issue_number)
        if not edition:
            raise ValueError(f"No edition with issue number {issue_number}; save the draft first")
        edition_id = edition["id"]
    found = rows(await app.DB.prepare(
        "SELECT * FROM runs WHERE kind = 'weekly_loop' AND session_id = ? AND json_extract(stats, '$.window') = ? "
        "ORDER BY id LIMIT 1").bind(session_id, window).all())
    finished = now() if status != "running" else None
    if not found:
        merged = {**(stats or {}), "window": window}
        await app.DB.prepare(
            "INSERT INTO runs (edition_id, kind, session_id, session_url, status, stats, started_at, finished_at) "
            "VALUES (?, 'weekly_loop', ?, ?, ?, ?, ?, ?)"
        ).bind(edition_id, session_id, session_url, status, json.dumps(merged), now(), finished).run()
    else:
        run = _run(found[0])
        merged = {**run["stats"], **(stats or {}), "window": window}
        await app.DB.prepare(
            "UPDATE runs SET edition_id = coalesce(?, edition_id), session_url = coalesce(?, session_url), "
            "status = ?, stats = ?, finished_at = coalesce(?, finished_at) WHERE id = ?"
        ).bind(edition_id, session_url, status, json.dumps(merged), finished, run["id"]).run()
    return _run(rows(await app.DB.prepare(
        "SELECT * FROM runs WHERE kind = 'weekly_loop' AND session_id = ? AND json_extract(stats, '$.window') = ? "
        "ORDER BY id LIMIT 1").bind(session_id, window).all())[0])


# --- Feedback and tracking -----------------------------------------------------------------------

async def list_feedback(app):
    return rows(await app.DB.prepare("SELECT * FROM feedback ORDER BY received_at DESC, id DESC").all())


def tracking_config():
    """What the desk tracks, from manifest.json: lanes, states, standing topics and cadence."""
    return [{"id": i, "category": t["category"], "value": t["value"], "label": t["label"], "active": True,
             "added_at": None} for i, t in enumerate(CONFIG["tracking"], 1)]
