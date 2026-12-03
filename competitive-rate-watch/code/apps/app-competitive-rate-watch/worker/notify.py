"""Who gets which email after a data refresh. Pure functions: no I/O, so they are easy to test."""
from app_config import CONFIG

APP_URL = CONFIG["appUrl"]
TITLE = CONFIG["title"]
SINCE_YEAR = CONFIG["market"]["since"][:4]

STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "D.C.", "FL": "Florida",
    "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa",
    "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland",
    "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri",
    "MT": "Montana", "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey",
    "NM": "New Mexico", "NY": "New York", "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio",
    "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island",
    "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah",
    "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin",
    "WY": "Wyoming",
}
ZERO_LABELS = ["New program", "Factors changed", "Discounts changed", "Fees changed", "Rules changed",
               "Wording only", "Adopted rates", "Not stated", "Program withdrawn", "No rate change"]
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def day(iso):
    if not iso:
        return ""
    return f"{MONTHS[int(iso[5:7]) - 1]} {int(iso[8:10])}"


def pct(v):
    if v is None:
        return "change not listed"
    sign = "+" if v > 0 else "−" if v < 0 else ""
    return f"{sign}{abs(v):.1f}%"


def _amount(v, note=None):
    if v is None:
        return {"new": "a new program", "closed": "a program closure"}.get(note, "a rate filing")
    return "a 0% rate filing" if v == 0 else pct(v)


def _paren(f):
    """The overall change in brackets for a title, or what the filing is when it has none."""
    if f["v"] is not None:
        return f" ({pct(f['v'])})"
    label = {"new": "new program", "closed": "program closure", "none": "no overall % stated"}.get(f["note"])
    return f" ({label})" if label else ""


def month(iso):
    return f"{MONTHS[int(iso[5:7]) - 1]} {iso[:4]}" if iso else ""


def long_day(iso):
    return f"{day(iso)}, {iso[:4]}" if iso else ""


def filings(data, customer=False):
    """Rows of the dataset as dicts (competitors only unless customer=True; the customer is index 0)."""
    brands = data["brands"]
    out = []
    for a in data["f"]:
        if (a[2] == 0) != customer:
            continue
        out.append({
            "t": a[0], "s": a[1], "b": a[2], "brand": brands[a[2]], "bk": a[5], "status": a[6],
            "sd": a[7], "dd": a[8], "v": a[9], "iv": a[10], "mx": a[11], "mn": a[12], "ph": a[14],
            "en": a[15], "er": a[16], "kind": a[17], "note": a[23] if len(a) > 23 else None,
        })
    return out


def _poss(name):
    return name + ("'" if name.endswith("s") else "'s")


def customer_last(data):
    """State -> the sentence the app shows about the customer's last rate change there."""
    last = {}
    for f in filings(data, customer=True):
        if f["bk"] == "d" and f["v"] not in (None, 0) and f["en"]:
            if f["s"] not in last or f["en"] > last[f["s"]]["en"]:
                last[f["s"]] = f
    you = _poss(data["brands"][0])
    return {s: f"{you} last {STATES.get(s, s)} change: {pct(f['v'])}, {month(f['en'])}" for s, f in last.items()}


def facts(f):
    """The same facts the app shows on each change, as one line."""
    out = []
    if f["iv"] not in (None, 0) and f["v"] not in (None, 0):
        out.append(f"Their data supported {pct(f['iv'])}")
    if f["mn"] is not None and f["mx"] is not None and (f["mn"] or f["mx"]):
        out.append(f"policies move {pct(f['mn'])} to {pct(f['mx'])}")
    if f["ph"]:
        out.append(f"{int(f['ph']):,} policyholders")
    if f["en"] and f["kind"] != "n":
        label = "requested for" if f["kind"] == "r" else "effective"
        out.append(f"{label} {long_day(f['en'])}")
    text = "; ".join(out)
    return text[:1].upper() + text[1:] if text else ""


def events(data, start, end):
    """Changes with a date in (start, end]: new filings, decisions, and dates taking effect."""
    zero = data.get("z") or {}
    rows = filings(data)
    you_last = customer_last(data)
    you = data["brands"][0]
    first_in_state = {}
    for f in sorted(rows, key=lambda r: r["sd"] or "9999"):
        first_in_state.setdefault((f["b"], f["s"]), f["t"])
    out = []
    for f in rows:
        z = zero.get(f["t"])
        base = {
            "t": f["t"], "brand": f["brand"], "state": f["s"], "v": f["v"],
            "zero": f["v"] == 0, "inside": (ZERO_LABELS[z[0]] + ": " + z[1]) if z else "",
            "facts": facts(f), "you": you_last.get(f["s"], f"{you} has no rate change on file in {STATES.get(f['s'], f['s'])} since {SINCE_YEAR}"),
            "firstInState": first_in_state.get((f["b"], f["s"])) == f["t"],
        }
        where = STATES.get(f["s"], f["s"])
        if f["sd"] and start < f["sd"] <= end:
            out.append({**base, "kind": "filed", "date": f["sd"],
                        "title": f"{f['brand']} filed {_amount(f['v'], f['note'])} in {where}"})
        if f["dd"] and start < f["dd"] <= end and f["bk"] in ("d", "w", "x"):
            verb = {"w": "withdrew its filing in", "x": "was disapproved in"}.get(f["bk"], "was approved in")
            out.append({**base, "kind": "decided", "date": f["dd"],
                        "title": f"{f['brand']} {verb} {where}{_paren(f)}"})
        if f["en"] and f["kind"] in ("a", "o") and start < f["en"] <= end:
            out.append({**base, "kind": "effective", "date": f["en"],
                        "title": f"{f['brand']}'s {where} change takes effect{_paren(f)}"})
    out.sort(key=lambda e: e["date"], reverse=True)
    return out


def key(e):
    return f"{e['t']}:{e['kind']}"


def announce(evts, known, today, seed=False):
    """Split changes into new and already announced. SERFF often posts a filing days after its date, so
    newness comes from this list, not from the change's date. `known` maps change -> the date it counts
    for in monthly emails: its own date when seeding (first run), else the day it was first seen."""
    known = dict(known)
    new = []
    for e in evts:
        if key(e) not in known:
            known[key(e)] = e["date"] if seed else today
            if not seed:
                new.append(e)
    return new, known


def prune(known, oldest):
    return {k: d for k, d in known.items() if d >= oldest}


def monthly_changes(evts, known, start, end):
    """Changes that came to light in (start, end], newest first."""
    return [e for e in evts if start < known.get(key(e), e["date"]) <= end]


def instant_matches(prefs, evts):
    """Every change, unless the person turned change emails off."""
    if (prefs.get("rules") or {}).get("instant") is False:
        return []
    return list(evts)


def _line(e):
    """One change, laid out like the app's preview: title, what moved, the customer's own last change, link."""
    link = f"{APP_URL}/?filing={e['t']}"
    lines = [f"**{e['title']}** · {day(e['date'])}"]
    if e.get("inside"):
        lines.append(e["inside"])
    if e.get("facts"):
        lines.append(e["facts"] + ".")
    lines.append(f"_{e['you']}_")
    lines.append(f"[Open filing ›]({link})")
    return "  \n".join(lines)


def monthly_email(prefs, evts, start, end):
    shown = evts[:60]
    parts = [f"**{len(evts)} changes** from {day(start)} to {day(end)}.", "\n\n---\n\n".join(_line(e) for e in shown)]
    if len(evts) > len(shown):
        parts.append(f"And {len(evts) - len(shown)} more in the app.")
    return {
        "subject": f"{TITLE}: {len(evts)} changes, {day(start)} to {day(end)}",
        "heading": "What changed this month",
        "previewText": f"{len(evts)} competitor rate changes",
        "body": "\n\n".join(parts),
    }


def instant_email(hits):
    shown = hits[:30]
    # Every change counts as told: the ones past 30 are summed up with a link to the full list.
    more = f"\n\n**And {len(hits) - len(shown)} more changes.** [See them all in the app ›]({APP_URL})" if len(hits) > len(shown) else ""
    first = hits[0]
    subject = first["title"] if len(hits) == 1 else f"{first['title']} and {len(hits) - 1} more"
    return {
        "subject": f"{TITLE}: {subject}",
        "heading": "What changed today",
        "previewText": subject,
        "body": "\n\n---\n\n".join(_line(e) for e in shown) + more,
    }
