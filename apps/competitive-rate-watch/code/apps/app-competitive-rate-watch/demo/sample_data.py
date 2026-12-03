"""Synthetic sample data for the local demo: a fictional customer, three fictional competitors and
their made-up rate filings. Every company, filing, number and tracking number here is invented.

Dates are set relative to today, so the "what changed" feed always has recent items. The values come
from a fixed random seed, so the same day always gives the same data.
"""
import random
from datetime import date, timedelta

# The setup a real customer puts in manifest.json (rateWatch), already in the form the backend uses.
CONFIG = {
    "appId": "app-competitive-rate-watch",
    "title": "Competitive Rate Watch",
    "tagline": "Sample data: fictional homeowners carriers, all 50 states + DC",
    "appUrl": "http://127.0.0.1",
    "filingUrl": "https://example.com/filings/{t}",
    "roster": [
        {"name": "Acme Mutual", "companies": ["ACME MUTUAL"], "groups": [90001], "program": "Acme Home Select"},
        {"name": "Northwind Insurance", "companies": ["NORTHWIND"], "groups": [90002], "program": "Northwind HO-3"},
        {"name": "Bluepeak Home", "companies": ["BLUEPEAK"], "groups": [90003]},
        {"name": "Fairlake Casualty", "companies": ["FAIRLAKE"], "groups": [90004], "program": "Fairlake Homeowners"},
    ],
    "market": {
        "label": "homeowners", "since": "2020-01-01", "trendsFrom": 2021, "typeOfInsurance": ["04.0%"],
        "productInclude": "", "productExclude": "", "florida": None,
        "searchHint": "companies with homeowners filings", "namePlaceholder": "Example Casualty",
    },
    "emailRecipients": ["analyst@example.com", "pricing@example.com"],
    "emailPlaceholder": "name@example.com",
}

COMPANIES = [
    "Acme Mutual Insurance Company", "Northwind Insurance Company", "Northwind Property and Casualty Company",
    "Bluepeak Home Insurance Company", "Fairlake Casualty Company",
]
# brand index -> (tracking prefix, company indexes, states it files in, typical yearly change)
BRANDS = {
    0: ("ACMU", [0], ["TX", "FL", "CA", "AZ", "GA", "IL", "NC", "OH", "PA", "VA", "CO", "TN"], 5.5),
    1: ("NWND", [1, 2], ["TX", "FL", "CA", "AZ", "GA", "IL", "NC", "OH", "MI", "WA", "NY", "SC", "CO"], 7.0),
    2: ("BLPK", [3], ["TX", "FL", "GA", "NC", "SC", "TN", "AZ", "OH"], 4.0),
    3: ("FRLK", [4], ["CA", "WA", "OR", "CO", "AZ", "IL", "PA", "VA", "TX"], 8.5),
}
ZERO_READINGS = [
    [1, "Territory relativities rebalanced; the statewide level is unchanged.", "Increases and decreases offset",
     [["Territory 12 relativity", "1.08", "1.15", "Coastal counties", "Actuarial Memorandum"],
      ["Territory 4 relativity", "0.97", "0.92", "", "Actuarial Memorandum"]]],
    [2, "New protective device discount for monitored water-leak sensors.", "Discount priced into existing rates",
     [["Water-leak sensor discount", None, "5%", "Monitored devices only", "Rate Manual Pages"]]],
    [4, "Roof age rule now applies to policies at renewal.", "Rule change only", []],
]


def _iso(d):
    return d.isoformat()


def build(today=None):
    """The dataset in the layout the refresh job publishes (see worker/pipeline.py build_rows)."""
    today = today or date.today()
    rng = random.Random(7)
    rows, zero = [], {}
    serial = 134_000_000
    since = today - timedelta(days=60)
    for b, (prefix, company_ids, states, drift) in BRANDS.items():
        for s in states:
            prev = None
            for year in range(2021, today.year + 1):
                if rng.random() < 0.25:
                    continue  # not every company files in every state every year
                serial += rng.randint(1_000, 9_000)
                t = f"{prefix}-{serial}"
                effective = date(year, rng.randint(1, 12), 1)
                if year == today.year and effective > today + timedelta(days=90):
                    effective = today + timedelta(days=rng.randint(10, 90))
                submitted = effective - timedelta(days=rng.randint(60, 180))
                decided = submitted + timedelta(days=rng.randint(20, 120))
                if year == today.year:
                    # Spread this year's filings over the feed: each company's states take turns at a
                    # new filing, a decision, a date taking effect and an older filing.
                    mode = (0.2, 0.5, 0.8, 0.95)[(b + states.index(s)) % 4]
                    if mode < 0.4:
                        submitted = today - timedelta(days=rng.randint(1, 55))
                        decided = None
                        effective = submitted + timedelta(days=rng.randint(60, 150))
                    elif mode < 0.7:
                        decided = today - timedelta(days=rng.randint(1, 50))
                        submitted = decided - timedelta(days=rng.randint(30, 120))
                        effective = decided + timedelta(days=rng.randint(-20, 60))
                    elif mode < 0.9:
                        effective = today - timedelta(days=rng.randint(1, 50))
                        decided = effective - timedelta(days=rng.randint(70, 120))
                        submitted = decided - timedelta(days=rng.randint(30, 120))
                pending = decided is None or decided > today
                if pending:
                    decided = None
                bucket, status = ("p", "Pending") if pending else ("d", "Approved")
                if not pending and rng.random() < 0.06:
                    bucket, status = "w", "Withdrawn"
                change = round(rng.gauss(drift, 4.0), 1)
                if rng.random() < 0.12:
                    change = 0.0
                indicated = round(change + abs(rng.gauss(2.5, 2.0)), 1) if change else None
                kind = "a" if bucket == "d" else "r"
                premium = rng.randint(2, 90) * 100_000
                rows.append([
                    t, s, b, "Homeowners", "Rate/Rule", bucket, status, _iso(submitted),
                    _iso(decided) if decided else None, change, indicated,
                    round(change + rng.uniform(3, 15), 1), round(change - rng.uniform(3, 15), 1),
                    premium, premium // rng.randint(900, 1600), _iso(effective), _iso(effective), kind,
                    prev[0] if prev else None, prev[1] if prev else None, prev[2] if prev else None,
                    rng.choice(company_ids), 0, None,
                ])
                if change == 0.0 and rng.random() < 0.7:
                    zero[t] = ZERO_READINGS[len(zero) % len(ZERO_READINGS)]
                if bucket == "d":
                    prev = (t, change, _iso(effective))
    rows.sort(key=lambda r: r[7])
    return {
        "brands": [r["name"] for r in CONFIG["roster"]],
        "companies": COMPANIES,
        "f": rows,
        "z": zero,
        "meta": {"today": _iso(today), "since": _iso(since), "cadence": "sample data"},
    }
