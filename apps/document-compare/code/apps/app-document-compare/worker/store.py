"""Comparisons in the app's database (D1) and their files in its private storage (R2).

D1 holds what lists and filters need. The diff, the page images and, until the comparison finishes,
the two uploaded PDFs are files under comparisons/<id>/.
"""
import json
import uuid
from datetime import datetime, timedelta, timezone

from util import now, rows

LIST_COLUMNS = ("id, doc_a_name, doc_b_name, full_text, status, error, change_count, additions_count, deletions_count, "
                "modifications_count, page_count_a, page_count_b, created_at, created_by")
# Longer than a job's time limit. An unfinished comparison this old will not finish.
STALE_AFTER = timedelta(minutes=30)
STALE_ERROR = "The comparison did not finish. Delete it and upload the documents again."


def document_key(comparison_id, side):
    return f"comparisons/{comparison_id}/document-{side}.b64"


def diff_key(comparison_id):
    return f"comparisons/{comparison_id}/diff.json"


def page_key(comparison_id, side, page, clean):
    return f"comparisons/{comparison_id}/pages/{side}{'-clean' if clean else ''}/{page}.png.b64"


# --- Files ---------------------------------------------------------------------------------------

async def put_text(app, key, text):
    await app.BLOBS.put(key, text)


async def get_text(app, key):
    # R2 answers a missing key with JavaScript null: treat anything without text() as missing.
    found = await app.BLOBS.get(key)
    return await found.text() if hasattr(found, "text") else None


async def _delete_keys(app, keys):
    try:
        from pyodide.ffi import to_js
    except ImportError:  # a job, or the local demo
        for key in keys:
            await app.BLOBS.delete(key)
        return
    for start in range(0, len(keys), 1000):  # R2 deletes up to 1,000 keys in one call
        await app.BLOBS.delete(to_js(keys[start:start + 1000]))


async def delete_documents(app, comparison_id):
    await _delete_keys(app, [document_key(comparison_id, side) for side in ("a", "b")])


async def delete_files(app, comparison_id, page_count_a, page_count_b):
    await _delete_keys(app, [diff_key(comparison_id)] + [document_key(comparison_id, s) for s in ("a", "b")] + [
        page_key(comparison_id, side, page, clean)
        for side, count in (("a", page_count_a), ("b", page_count_b))
        for page in range(count) for clean in (True, False)])


# --- Comparisons ---------------------------------------------------------------------------------

def _with_stale_failure(row):
    """Show a comparison whose job died as failed rather than processing for ever."""
    if row["status"] == "processing" and "updated_at" in row:
        age = datetime.now(timezone.utc) - datetime.fromisoformat(row["updated_at"])
        if age > STALE_AFTER:
            return {**row, "status": "failed", "error": STALE_ERROR}
    return row


async def create(app, user_id, name_a, name_b, full_text):
    comparison_id = str(uuid.uuid4())
    await app.DB.prepare(
        "INSERT INTO comparisons (id, doc_a_name, doc_b_name, full_text, status, created_by, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, 'uploading', ?, ?, ?)"
    ).bind(comparison_id, name_a, name_b, 1 if full_text else 0, user_id, now(), now()).run()
    return comparison_id


async def list_all(app, limit=200):
    """Comparisons newest first, without those still uploading."""
    found = rows(await app.DB.prepare(
        f"SELECT {LIST_COLUMNS}, updated_at FROM comparisons WHERE status <> 'uploading' "
        "ORDER BY created_at DESC, id LIMIT ?").bind(limit).all())
    return [_with_stale_failure(row) for row in found]


async def get_row(app, comparison_id):
    found = rows(await app.DB.prepare("SELECT * FROM comparisons WHERE id = ?").bind(comparison_id).all())
    return _with_stale_failure(found[0]) if found else None


async def delete_abandoned_uploads(app, user_id):
    """Remove this person's uploads that were never finished, such as when they closed the page."""
    before = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat(timespec="seconds")
    for row in rows(await app.DB.prepare(
            "SELECT * FROM comparisons WHERE status = 'uploading' AND created_by = ? AND created_at < ? LIMIT 5"
    ).bind(user_id, before).all()):
        await delete(app, row)


async def start(app, comparison_id):
    """Move an uploaded comparison to processing. False if it already moved."""
    return bool(rows(await app.DB.prepare(
        "UPDATE comparisons SET status = 'processing', updated_at = ? WHERE id = ? AND status = 'uploading' "
        "RETURNING id").bind(now(), comparison_id).all()))


async def touch(app, comparison_id):
    await app.DB.prepare("UPDATE comparisons SET updated_at = ? WHERE id = ?").bind(now(), comparison_id).run()


async def set_page_counts(app, comparison_id, page_count_a, page_count_b):
    """Saved before the pages are drawn, so that delete() finds the images of a job that died."""
    await app.DB.prepare("UPDATE comparisons SET page_count_a = ?, page_count_b = ? WHERE id = ?").bind(
        page_count_a, page_count_b, comparison_id).run()


async def complete(app, comparison_id, counts):
    names = list(counts)
    return bool(rows(await app.DB.prepare(
        f"UPDATE comparisons SET status = 'complete', updated_at = ?, {', '.join(f'{n} = ?' for n in names)} "
        "WHERE id = ? AND status = 'processing' RETURNING id"
    ).bind(now(), *[counts[n] for n in names], comparison_id).all()))


async def fail(app, comparison_id, message):
    await app.DB.prepare(
        "UPDATE comparisons SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND status = 'processing'"
    ).bind(message, now(), comparison_id).run()
    await delete_documents(app, comparison_id)


async def delete(app, row):
    await app.DB.prepare("DELETE FROM change_annotations WHERE comparison_id = ?").bind(row["id"]).run()
    await app.DB.prepare("DELETE FROM comparisons WHERE id = ?").bind(row["id"]).run()
    await delete_files(app, row["id"], row["page_count_a"], row["page_count_b"])


# --- The diff, and what the agent adds to it -----------------------------------------------------

async def load_diff(app, comparison_id):
    """The stored diff with the agent's note on each change."""
    text = await get_text(app, diff_key(comparison_id))
    if text is None:
        return None
    result = json.loads(text)
    notes = {row["change_id"]: row for row in rows(await app.DB.prepare(
        "SELECT change_id, explanation, coverage_effect FROM change_annotations WHERE comparison_id = ?"
    ).bind(comparison_id).all())}
    for change in result["changes"]:
        note = notes.get(change["id"])
        if note:
            change["explanation"] = note["explanation"]
            change["coverage_effect"] = note["coverage_effect"]
    return result


async def save_annotations(app, comparison_id, annotations, user_id):
    for note in annotations:
        await app.DB.prepare(
            "INSERT OR REPLACE INTO change_annotations "
            "(comparison_id, change_id, explanation, coverage_effect, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(comparison_id, note["change_id"], note["explanation"], note["coverage_effect"], user_id, now()).run()


async def save_json(app, comparison_id, column, value):
    if column not in ("coverage_impact", "filing_context"):
        raise ValueError(f"Unknown column {column}")
    await app.DB.prepare(f"UPDATE comparisons SET {column} = ?, updated_at = ? WHERE id = ?").bind(
        json.dumps(value, ensure_ascii=False), now(), comparison_id).run()
