"""The roster the app uses: the config's customer and competitors, plus the team's changes to it.

manifest.json (rateWatch) owns the customer and the built-in competitors. The team can hide a
built-in competitor and add its own; those changes are stored in settings.roster. A config change
(a new competitor, a renamed one) takes effect on the next load without losing the team's changes.
"""
import json

import pipeline as P
from app_config import CONFIG


def merge(stored):
    """Built-in entries in config order (hidden if the team hid them), then the team's own entries."""
    stored = [r for r in stored or [] if isinstance(r, dict) and r.get("name")]
    by_name = {r["name"]: r for r in stored}
    builtin = {r["name"] for r in P.DEFAULT_ROSTER}
    out = []
    for i, r in enumerate(P.DEFAULT_ROSTER):
        entry = dict(r)
        if i and by_name.get(r["name"], {}).get("hidden"):
            entry["hidden"] = True
        out.append(entry)
    for r in stored:
        # Only competitors the team added; a built-in the manifest no longer lists stays gone.
        if r["name"] not in builtin and r.get("companies") and (r.get("custom") or "added_by" in r):
            out.append(dict(r))
    return out


async def load_roster(app):
    from refresh import rows_of  # refresh imports this module

    rows = rows_of(await app.DB.prepare("SELECT value FROM settings WHERE key = 'roster'").all())
    stored = []
    if rows:
        try:
            value = json.loads(rows[0]["value"])
            stored = value if isinstance(value, list) else []
        except ValueError:
            pass
    return merge(stored)


def stored_form(roster):
    """What is saved: the built-ins the team hid, and the competitors the team added. The manifest
    stays the source of the built-in list, so removing or renaming one there takes effect."""
    out = []
    for r in roster[1:]:
        if is_builtin(r["name"]):
            if r.get("hidden"):
                out.append({"name": r["name"], "hidden": True})
        else:
            out.append({**r, "custom": True})
    return out


async def store_roster(app, roster):
    await app.DB.prepare(
        "INSERT INTO settings (key, value) VALUES ('roster', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).bind(json.dumps(stored_form(roster))).run()


def is_builtin(name):
    return name in {r["name"] for r in P.DEFAULT_ROSTER}


def public_config():
    """What the interface needs to name things and link out; sent with the dataset."""
    market = CONFIG["market"]
    label = market.get("label") or ""
    return {
        "title": CONFIG["title"],
        "tagline": CONFIG.get("tagline") or "",
        "marketLabel": label,
        "sinceYear": market["since"][:4],
        "trendsFrom": market["trendsFrom"],
        "filingUrl": CONFIG["filingUrl"],
        "programs": {r["name"]: r["program"] for r in CONFIG["roster"] if r.get("program")},
        "programFallback": (label[:1].upper() + label[1:] + " program") if label else "Rate filings",
        "searchHint": market.get("searchHint") or "filing companies",
        "namePlaceholder": market.get("namePlaceholder") or "Acme Mutual",
        "emailPlaceholder": CONFIG.get("emailPlaceholder") or "name@company.com",
    }
