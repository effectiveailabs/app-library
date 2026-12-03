"""Team-shared lists: email recipients and the competitor roster."""
import re
from datetime import datetime, timezone

import pipeline as P
import roster as RO
from recipients import ALLOWED

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
COMPANY = re.compile(r"^[A-Z0-9 &.,'()-]{3,60}$")
SEARCH = re.compile(r"^[A-Za-z0-9 &.-]{3,40}$")


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


from refresh import rows_of  # noqa: E402  (works for Worker and job result objects)


# Recipients ---------------------------------------------------------------

async def list_recipients(app):
    rows = rows_of(await app.DB.prepare(
        "SELECT email, daily, monthly, added_at FROM recipients ORDER BY email"
    ).all())
    return [{"email": r["email"], "daily": bool(r["daily"]), "monthly": bool(r["monthly"])} for r in rows]


async def save_recipient(app, user_id, body):
    email = str(body.get("email") or "").strip().lower()
    if not EMAIL.match(email):
        return 400, {"error": "Enter a full email address"}
    if email not in ALLOWED:
        return 400, {"error": f"{email} can't get emails from this app yet. Ask Effective to add it; it takes a few minutes."}
    daily = 1 if body.get("daily", True) else 0
    monthly = 1 if body.get("monthly", True) else 0
    await app.DB.prepare(
        "INSERT INTO recipients (email, daily, monthly, added_by, added_at) VALUES (?, ?, ?, ?, ?) "
        "ON CONFLICT(email) DO UPDATE SET daily = excluded.daily, monthly = excluded.monthly"
    ).bind(email, daily, monthly, user_id, now()).run()
    return 200, {"ok": True, "recipients": await list_recipients(app)}


async def remove_recipient(app, body):
    email = str(body.get("email") or "").strip().lower()
    await app.DB.prepare("DELETE FROM recipients WHERE email = ?").bind(email).run()
    return 200, {"ok": True, "recipients": await list_recipients(app)}


# Competitor roster --------------------------------------------------------

load_roster = RO.load_roster
_store_roster = RO.store_roster


def public_roster(roster):
    return [{"name": r["name"], "hidden": bool(r.get("hidden")), "custom": not RO.is_builtin(r["name"]),
             "companies": r.get("companies") or [], "groups": r.get("groups") or []}
            for r in roster[1:]]


async def change_roster(app, user_id, body):
    """hide / show / remove / add a competitor. Returns (status, payload, needs_refresh)."""
    roster = await load_roster(app)
    action = body.get("action")
    name = str(body.get("name") or "").strip()
    index = next((i for i, r in enumerate(roster) if r["name"] == name), None)
    if action in ("hide", "show", "remove"):
        if index is None or index == 0:
            return 404, {"error": "No such competitor"}, False
        if action == "remove":
            if RO.is_builtin(roster[index]["name"]):
                return 400, {"error": "Built-in competitors can be hidden, not removed"}, False
            roster.pop(index)
        else:
            roster[index]["hidden"] = action == "hide"
        await _store_roster(app, roster)
        return 200, {"ok": True, "roster": public_roster(roster)}, action == "remove"
    if action == "add":
        if not 2 <= len(name) <= 40 or index is not None:
            return 400, {"error": "Use a new name of 2 to 40 characters"}, False
        companies = [str(c).strip().upper() for c in body.get("companies") or []][:6]
        if not companies or not all(COMPANY.match(c) for c in companies):
            return 400, {"error": "Add at least one filing company name"}, False
        try:
            groups = sorted({int(g) for g in body.get("groups") or []})[:5]
        except (TypeError, ValueError):
            return 400, {"error": "Group codes must be numbers"}, False
        if not groups or not all(0 < g < 100000 for g in groups):
            return 400, {"error": "Pick a filing company from the search so its group code is known"}, False
        roster.append({"name": name, "companies": companies, "groups": groups, "added_by": user_id})
        await _store_roster(app, roster)
        return 200, {"ok": True, "roster": public_roster(roster)}, True
    return 400, {"error": "action must be hide, show, remove or add"}, False


def visible_dataset(data, roster):
    """Drop hidden competitors from the dataset and renumber the rest (the customer stays first)."""
    hidden = {r["name"] for r in roster if r.get("hidden")}
    if not hidden:
        return data
    names = data["brands"]
    keep = [i for i, n in enumerate(names) if n not in hidden]
    remap = {old: new for new, old in enumerate(keep)}
    rows = []
    for row in data["f"]:
        if row[2] in remap:
            row = list(row)
            row[2] = remap[row[2]]
            rows.append(row)
    return {**data, "brands": [names[i] for i in keep], "f": rows}


async def search_companies(app, serff_sql, query):
    """Filing companies with filings in the configured market whose name matches the query."""
    if not SEARCH.match(query or ""):
        return 400, {"error": "Type 3 to 40 letters or numbers"}
    q = query.replace("'", "").replace("%", "").replace("_", " ")
    market = P.market_where()
    if P.florida_where():
        market = f"({market}) or ({P.florida_where()})"
    rows = await serff_sql(app,
        "select company_name c, naic_group_code g, count(*) n, (array_agg(distinct insurance_product_name))[1:2] p "
        f"from public.serff_filing_info f where ({market}) "
        f"and company_name ilike '%{q}%' and naic_group_code is not null group by 1,2 order by 3 desc limit 15")
    return 200, {"companies": [{"company": r["c"], "group": int(r["g"]), "filings": int(r["n"]),
                                "products": [str(p) for p in (r.get("p") or [])][:2]} for r in rows]}
