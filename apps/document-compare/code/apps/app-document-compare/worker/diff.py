"""Compare the text of two PDFs: which pages count, the line diff, and what each view shows.

Plain Python with no PDF library, so the Worker, the job and the tests can all import it.
worker/pdf.py reads and draws the pages.

Two modes:
- page by page (default): page N of the original against page N of the revised document. Best for two
  editions of one form, whose page breaks mostly match.
- full text: all pages of each document as one text. Best for two different forms, whose page breaks
  have nothing to do with each other.
"""
import difflib
import re
from collections import Counter

# Lines that mark a copyright cover sheet or a watermark.
_BOILERPLATE = [
    re.compile(r"copyrighted?\s+material", re.IGNORECASE),
    re.compile(r"insurance\s+services\s+office", re.IGNORECASE),
    re.compile(r"all\s+rights\s+reserved", re.IGNORECASE),
    re.compile(r"permission\s+.*\s+reproduce", re.IGNORECASE),
]
# A line that is only a copyright notice. Stricter than the above, because full-text mode drops these
# lines: a clause that mentions ISO or copyrighted material must stay.
_NOTICE = re.compile(
    r"^\W*(?:(?:this\s+\w+\s+)?(?:includes?|contains?)\s+)?copyrighted?\s+material"
    r"(?:\W*$|.*(?:insurance\s+services\s+office|permission))"
    r"|(?:©|\(c\)|copyright\b).*(?:insurance\s+services\s+office|all\s+rights\s+reserved)"
    r"|^\W*insurance\s+services\s+office(?:,?\s*inc)?[\W\d]*$"
    r"|^\W*all\s+rights\s+reserved\W*$", re.IGNORECASE)


def _is_boilerplate_line(line):
    return any(p.search(line) for p in _BOILERPLATE)


def is_boilerplate_page(text, threshold=0.40):
    """True for a page with no text, or one that is mostly copyright notices or watermarks."""
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    if not lines:
        return True
    hits = sum(1 for line in lines if _is_boilerplate_line(line))
    return hits / len(lines) >= threshold or (len(lines) - hits < 5 and hits > 10)


def content_pages(pages):
    """Indexes of the pages to compare; every page when the filter would leave none."""
    return [i for i, text in enumerate(pages) if not is_boilerplate_page(text)] or list(range(len(pages)))


def _escape(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def _lines(text, page):
    """The page's lines as (text, page index, how many lines above it on the page say the same)."""
    seen, result = Counter(), []
    for line in text.splitlines():
        result.append((line, page, seen[line.strip()]))
        seen[line.strip()] += 1
    return result


def _joined(lines):
    return "\n".join(line[0] for line in lines).strip()


def _context(lines, index):
    return "\n".join(line[0] for line in lines[max(0, index - 1):index + 2]).strip()[:200]


def _opcodes(a, b):
    """difflib's opcodes, with the unchanged start and end matched first.

    In a text full of repeated lines, difflib alone can pair the wrong copies and mark unchanged lines.
    autojunk would make it ignore lines that repeat often in a long text."""
    shorter = min(len(a), len(b))
    start = next((i for i in range(shorter) if a[i] != b[i]), shorter)
    rest = shorter - start
    end = next((i for i in range(rest) if a[-1 - i] != b[-1 - i]), rest)
    if start:
        yield "equal", 0, start, 0, start
    middle = difflib.SequenceMatcher(None, a[start:len(a) - end], b[start:len(b) - end], autojunk=False)
    for tag, i1, i2, j1, j2 in middle.get_opcodes():
        yield tag, i1 + start, i2 + start, j1 + start, j2 + start
    if end:
        yield "equal", len(a) - end, len(a), len(b) - end, len(b)


def _compare(a, b, out):
    """Diff two lists of _lines() into `out`. Returns one left/right block."""
    left, right, count = [], [], 0
    for tag, i1, i2, j1, j2 in _opcodes([line[0] for line in a], [line[0] for line in b]):
        old, new = a[i1:i2], b[j1:j2]
        if tag == "equal":
            for (text, *_), (same, *_) in zip(old, new):
                out["redline"].append(_escape(text))
                left.append({"text": text, "type": "equal"})
                right.append({"text": same, "type": "equal"})
            continue
        for k in range(max(len(old), len(new))):
            was = old[k][0] if k < len(old) else ""
            now = new[k][0] if k < len(new) else ""
            left.append({"text": was, "type": "delete" if was else "empty"})
            right.append({"text": now, "type": "insert" if now else "empty"})
        original, revised = _joined(old), _joined(new)
        if not original and not revised:
            continue  # only blank lines differ
        kind = "modification" if original and revised else "deletion" if original else "addition"
        count += 1
        out["changes"].append({
            # Numbered in reading order, so a retried job gives every change the same ID.
            "id": f"c{len(out['changes']) + 1}",
            "type": kind,
            "page": (old if original else new)[0][1] + 1,
            "original": original,
            "revised": revised,
            "context": _context(a, i1) if original else _context(b, j1),
        })
        for lines, tag_name, side in ((old, "del", "highlights_a"), (new, "ins", "highlights_b")):
            for text, page, nth in lines:
                if text.strip():
                    out["redline"].append(f"<{tag_name}>{_escape(text)}</{tag_name}>")
                    out[side].setdefault(page, []).append((text, nth, kind))
    return {"left": left, "right": right, "change_count": count}


def compute_diff(pages_a, pages_b, full_text=False):
    """Compare two lists of page texts. Pages in the result count from 1 in the lists given.

    `highlights_a` and `highlights_b` map a page index to its changed lines: the text, how many lines
    above it on the page say the same, and the kind of change."""
    out = {"changes": [], "redline": [], "highlights_a": {}, "highlights_b": {}}
    blocks = []
    if full_text:
        def lines(pages):
            return [line for i, text in enumerate(pages) for line in _lines(text, i) if not _NOTICE.search(line[0])]
        blocks.append({"page": 1, **_compare(lines(pages_a), lines(pages_b), out)})
    else:
        for i in range(max(len(pages_a), len(pages_b))):
            if i:
                out["redline"].append('<hr class="page-break"/>')
            a = _lines(pages_a[i], i) if i < len(pages_a) else []
            b = _lines(pages_b[i], i) if i < len(pages_b) else []
            blocks.append({"page": i + 1, **_compare(a, b, out)})
    return {
        "mode": "full_text" if full_text else "paged",
        "page_diffs": blocks,
        "changes": out["changes"],
        "redline_html": "<br>\n".join(out["redline"]),
        "total_pages": max(len(pages_a), len(pages_b)),
        "highlights_a": out["highlights_a"],
        "highlights_b": out["highlights_b"],
    }
