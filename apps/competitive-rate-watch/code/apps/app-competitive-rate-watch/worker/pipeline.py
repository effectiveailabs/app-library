"""Build the Rate Watch dataset from SERFF. Pure functions plus the SQL the refresh job runs.

Whose filings, which line of business and which SERFF records count all come from manifest.json
(copied to worker/app_config.py). Effective dates use the actual date, else the requested date, else the
"on approval" decision date; Florida's overall change comes from its review sheet.
"""
import re

from app_config import CONFIG

# The roster. The first entry is the customer; the rest are its competitors. A filing belongs to an
# entry when its company name contains one of `companies`; `groups` are the NAIC group codes searched
# in SERFF; `product` (optional) must appear in the product name. The team can hide these and add
# more in the app (roster.py).
DEFAULT_ROSTER = [
    {k: v for k, v in r.items() if k in ("name", "companies", "groups", "product")} for r in CONFIG["roster"]
]
BRANDS = [r["name"] for r in DEFAULT_ROSTER]
MARKET = CONFIG["market"]
SINCE = MARKET["since"]


def _q(value):
    """A config value inside a SQL string literal (configure.mjs already refuses quotes)."""
    return str(value).replace("'", "''")


def _product_filters():
    """The product name patterns, which apply to every source, Florida's included."""
    parts = []
    if MARKET.get("productInclude"):
        parts.append(f"f.insurance_product_name ~* '{_q(MARKET['productInclude'])}'")
    if MARKET.get("productExclude"):
        parts.append(f"coalesce(f.insurance_product_name,'') !~* '{_q(MARKET['productExclude'])}'")
    return parts


def market_where():
    """The line of business: type of insurance, product name patterns and the start date."""
    toi = " or ".join(f"f.type_of_insurance like '{_q(t)}'" for t in MARKET["typeOfInsurance"])
    return " and ".join([f"({toi})", f"f.submission_date>='{_q(SINCE)}'"] + _product_filters())


def florida_where():
    """Florida's own source, when the config names one: its filings carry a sub-type of insurance
    rather than the NAIC type codes other states use. None when the config has no Florida source."""
    fl = MARKET.get("florida")
    if not fl:
        return None
    return " and ".join(["f.state='FL'", f"f.submission_date>='{_q(SINCE)}'",
                         f"f.sub_type_of_insurance ~* '{_q(fl['subTypeOfInsurance'])}'"] + _product_filters())


def where_for(roster):
    """Filings in the market for the roster's NAIC groups."""
    groups = sorted({int(g) for r in roster for g in r.get("groups") or []})
    return (f"from public.serff_filing_info f where {market_where()} "
            f"and f.naic_group_code in ({','.join(str(g) for g in groups) or '0'})")


def florida_for(roster):
    """Florida filings for the roster's companies, or None. Matched by company name (as brand() does),
    since Florida records may lack a group code."""
    base = florida_where()
    if not base:
        return None
    names = sorted({c for r in roster for c in r.get("companies") or [] if c})
    match = " or ".join(f"upper(f.company_name) like '%{_q(c)}%'" for c in names) or "false"
    return f"from public.serff_filing_info f where {base} and ({match})"


def sql_base(where):
    return ("select f.id,f.serff_tracking_number t,f.state s,f.company_name c,f.insurance_product_name p,"
            "f.filing_type ft,f.disposition_status ds,f.submission_date::date sd,f.disposition_date::date dd,"
            "r.overall_rate_impact v,r.overall_indicated_change iv,r.max_change mx,r.min_change mn,"
            "r.written_premium wp,r.num_policyholders_affected ph "
            + where.replace("from public.serff_filing_info f",
                            "from public.serff_filing_info f left join public.serff_rate_impact r "
                            "on r.serff_tracking_number=f.serff_tracking_number"))


def sql_florida(where):
    return ("select f.id,f.serff_tracking_number t,f.state s,f.company_name c,f.insurance_product_name p,"
            "f.filing_type ft,f.disposition_status ds,f.submission_date::date sd,f.disposition_date::date dd "
            + where)


SQL_EXT = ("select e.serff_filing_id id,jsonb_build_object('n',g->'Effective Date (New)','r',g->'Effective Date (Renewal)',"
           "'qn',g->'Effective Date Requested (New)','qr',g->'Effective Date Requested (Renewal)') ga,"
           "jsonb_build_object('lf',x->'SERFF Tracking Number of Last Filing','lv',x->'Overall Percentage of Last Rate Revision',"
           "'ld',x->'Effective Date of Last Rate Revision') ri "
           "from (select serff_filing_id,metadata_json->'Filing at a Glance' g,metadata_json->'Rate Information' x "
           "from public.serff_extractions) e "
           "where e.serff_filing_id in (select f.id {where})")
SQL_DESCRIPTIONS = ("select f.serff_tracking_number t,left(e.metadata_json->'General Information'->>'Filing Description',600) de "
                    "from public.serff_filing_info f join public.serff_extractions e on e.serff_filing_id=f.id "
                    "where f.serff_tracking_number in ({ids})")
FL_GREP = ["-r", "-i", "-E", "Final Overall %|Combined overall indications:|annual rate filing (certification|exemption)|"
           "rate certification|overall rate (change|impact|level change) of|statewide (rate level )?indication of|"
           "program withdrawal|no longer writing|new program|underwriting guideline|"
           "extension (of|on) (the |our |its )?annual rate filing"]
GAP_GREP = ["-i", "-E", "^ *Effective Date( \\((New|Renewal)\\):| Requested)? "]


def brand(company, product="", roster=None):
    """Index of the roster entry a filing company belongs to, or None."""
    u = (company or "").upper()
    p = (product or "").upper()
    for i, r in enumerate(roster or DEFAULT_ROSTER):
        if any(k and k in u for k in r.get("companies") or []):
            if r.get("product") and r["product"] not in p:
                continue
            return i
    return None


def iso(s):
    if not s:
        return None
    s = str(s)
    m = re.match(r"(\d\d)/(\d\d)/(\d{4})", s)
    if m:
        return f"{m.group(3)}-{m.group(1)}-{m.group(2)}"
    m = re.match(r"(\d{4}-\d\d-\d\d)", s)
    return m.group(1) if m else None


def num(x):
    if x is None:
        return None
    try:
        return round(float(str(x).replace("%", "").replace(",", "").replace("$", "")), 2)
    except ValueError:
        return None


def bucket(status, decided):
    s = (status or "").lower()
    if "withdr" in s:
        return "w"
    if "reject" in s or "disappr" in s:
        return "x"
    if not decided or s in ("", "open") or "pending" in s:
        return "p"
    return "d"


def _title(c):
    c = re.sub(r"\s+", " ", c or "").strip()
    if c.isupper():
        return c.title().replace(" Of ", " of ")
    return c


def _k(obj, long_key, short_key):
    """Extraction fields arrive under their SERFF names or the short names SQL_EXT uses."""
    value = obj.get(short_key)
    return value if value is not None else obj.get(long_key)


def build_rows(base, ext, fl, flext, roster=None):
    """Rows in the dataset's positional layout, plus the company name list."""
    companies = []
    rows = []
    seen = set()
    for x, extmap in [(x, ext) for x in base] + [(x, flext) for x in fl]:
        if x["t"] in seen:
            continue
        seen.add(x["t"])
        if not x.get("ft") or "rate" not in x["ft"].lower():
            continue
        b = brand(x.get("c"), x.get("p") or "", roster)
        if b is None:
            continue
        m = extmap.get(x["id"]) or {}
        ga = m.get("ga") or {}
        ri = m.get("ri") or {}
        sd, dd = iso(x.get("sd")), iso(x.get("dd"))
        en, er = iso(_k(ga, "Effective Date (New)", "n")), iso(_k(ga, "Effective Date (Renewal)", "r"))
        qn, qr = iso(_k(ga, "Effective Date Requested (New)", "qn")), iso(_k(ga, "Effective Date Requested (Renewal)", "qr"))
        kind = "a" if (en or er) else "r" if (qn or qr) else "n"
        eff_n = en or (qn if kind == "r" else None)
        eff_r = er or (qr if kind == "r" else None)
        if kind == "a" and not en:
            eff_n = er
        if kind == "r" and not qn:
            eff_n = qr
        name = _title(x.get("c"))
        if name not in companies:
            companies.append(name)
        rows.append([
            x["t"], x["s"], b, (x.get("p") or "").strip().replace("\ufffd", "®"), x["ft"], bucket(x.get("ds"), dd), x.get("ds"),
            sd, dd, num(x.get("v")), num(x.get("iv")), num(x.get("mx")), num(x.get("mn")), num(x.get("wp")),
            x.get("ph"), eff_n, eff_r, kind,
            _k(ri, "SERFF Tracking Number of Last Filing", "lf") or None,
            num(_k(ri, "Overall Percentage of Last Rate Revision", "lv")),
            iso(_k(ri, "Effective Date of Last Rate Revision", "ld")),
            companies.index(name), 0, None,
        ])
    return rows, companies


def apply_florida(rows, grep_by_tracking):
    """Florida's overall change comes from the review sheet text ('Final Overall %')."""
    filled = 0
    for o in rows:
        txt = grep_by_tracking.get(o[0])
        if not txt:
            continue
        m = re.search(r"Proposed Overall %:\s*(-?[\d.]+)?\s*%?\s*Final Overall %:\s*(-?[\d.]+)?\s*%?\s*"
                      r"Combined overall indications:\s*(-?[\d.]+)?", txt)
        if not m:
            continue
        p, f, i = [float(v) if v not in (None, "", ".") else None for v in m.groups()]
        value = f if f is not None else p
        if value is None:
            continue
        o[9], o[10], o[22] = value, i, 2 if f is not None else 1
        filled += 1
    return filled


_PCT = r"([+-]?\d+(?:\.\d+)?)\s*%"


def classify_florida(rows, grep_by_tracking):
    """Florida files much that is not a rate change under "Rates". Without a review sheet:
    - read the overall change from the company's own memo (open filings have no sheet yet; src 3);
    - drop yearly rate certifications and extension requests (no rate change: the company certifies its
      rates are still adequate, or asks for more time to file);
    - label the rest (new program, program closed, no overall change stated) in column 23.
    Returns how many rows were filled, dropped and labelled."""
    out = {"memo": 0, "certifications": 0, "labelled": 0}
    keep = []
    for o in rows:
        txt = grep_by_tracking.get(o[0]) or ""
        if o[1] != "FL" or o[9] is not None:
            keep.append(o)
            continue
        low = txt.lower()
        m = re.search(r"overall rate (?:change|impact|level change) of\s*" + _PCT, txt, re.I)
        stated = float(m.group(1)) if m else None
        # A stated non-zero change always stays, whatever else the documents say.
        if not stated and "informational" in (o[6] or "").lower() and re.search(
                r"annual rate filing (certification|exemption)|rate certification|"
                r"extension (of|on) (the |our |its )?annual rate filing", low):
            out["certifications"] += 1
            continue
        if m and o[5] != "w":
            o[9], o[22] = stated, 3
            ind = re.search(r"statewide (?:rate level )?indication of\s*" + _PCT, txt, re.I)
            o[10] = float(ind.group(1)) if ind else o[10]
            out["memo"] += 1
        elif o[5] != "w":
            if re.search(r"program withdrawal|no longer writing", low):
                o[23] = "closed"
            elif "new program" in low:
                o[23] = "new"
            elif o[5] == "d" or "underwriting guideline" in low:
                o[23] = "none"
            out["labelled"] += 1 if o[23] else 0
        keep.append(o)
    rows[:] = keep
    return out


def apply_date_gaps(rows, grep_by_tracking):
    """Fill effective dates our extraction missed from the SERFF summary text."""
    fixed = 0
    for o in rows:
        txt = grep_by_tracking.get(o[0])
        if not txt:
            continue
        an = re.search(r"Effective Date \(New\):\s+(\d\d/\d\d/\d{4})", txt)
        ar = re.search(r"Effective Date \(Renewal\):\s+(\d\d/\d\d/\d{4})", txt)
        plain = re.findall(r"Effective Date\s{3,}(\d\d/\d\d/\d{4})", txt)
        if an or ar:
            o[15], o[16], o[17] = iso((an or ar).group(1)), iso((ar or an).group(1)), "a"
        elif o[17] == "n" and plain:
            o[15], o[16], o[17] = iso(plain[0]), iso(plain[1]) if len(plain) > 1 else None, "r"
        elif o[17] == "n" and re.search("On Approval", txt, re.I) and o[8]:
            o[15], o[16], o[17] = o[8], o[8], "o"
        else:
            continue
        fixed += 1
    return fixed


def finish(rows):
    for o in rows:
        for k in (9, 10, 11, 12):
            if o[k] is not None:
                o[k] = round(o[k] + 1e-9, 1) + 0.0
        if o[13] is not None:
            o[13] = int(o[13])
    return rows


def needs_gap_check(o):
    return o[2] != 0 and o[5] == "d" and o[17] in ("n", "r") and o[1] != "FL"


def is_zero_rate(o):
    return o[9] == 0


def diff(old_rows, new_rows):
    """What changed between two datasets: new filings and filings whose status, dates or change moved."""
    old = {o[0]: o for o in old_rows}
    added, changed = [], []
    for o in new_rows:
        prev = old.get(o[0])
        if prev is None:
            added.append(o[0])
            continue
        moved = [name for name, k in (("status", 5), ("decision", 8), ("change", 9), ("effective", 15), ("date kind", 17))
                 if prev[k] != o[k]]
        if moved:
            changed.append({"t": o[0], "fields": moved})
    removed = [t for t in old if t not in {o[0] for o in new_rows}]
    return {"added": added, "changed": changed, "removed": removed}


# Quote check for 0% readings: a quote counts when it appears in the source text, ignoring case,
# spacing and punctuation, or when at least 30 characters of it appear unbroken.
def _norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def quote_found(quote, source_text):
    q, src = _norm(quote), _norm(source_text)
    if not q or not src:
        return False
    if len(q) <= 30:
        return len(q) >= 8 and q in src
    if q in src:
        return True
    return any(q[i:i + 30] in src for i in range(0, len(q) - 29, 3))
