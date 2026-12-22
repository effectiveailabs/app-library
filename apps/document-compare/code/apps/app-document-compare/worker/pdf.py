"""Read and draw PDF pages with PyMuPDF.

PyMuPDF is native code: it is installed where jobs run but cannot load in the Worker. Import this
module only inside run_job. PyMuPDF is not thread-safe, so pages are drawn one at a time.
"""
import fitz  # PyMuPDF

DPI = 150
MAX_PAGES = 150
COLORS = {  # red, green, amber
    "deletion": (1.0, 0.6, 0.6),
    "addition": (0.5, 0.9, 0.5),
    "modification": (1.0, 0.85, 0.4),
}


class UnreadablePdf(ValueError):
    """The person can fix this: the message says what is wrong with their file."""


def open_pdf(data, name):
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as error:
        raise UnreadablePdf(f"{name} could not be read as a PDF.") from error
    if doc.needs_pass:
        raise UnreadablePdf(f"{name} is password protected. Remove the password and upload it again.")
    if not doc.page_count:
        raise UnreadablePdf(f"{name} has no pages.")
    if doc.page_count > MAX_PAGES:
        raise UnreadablePdf(f"{name} has {doc.page_count} pages; the limit is {MAX_PAGES}.")
    return doc


def page_texts(doc, name):
    pages = [page.get_text("text") for page in doc]
    if not any(text.strip() for text in pages):
        # Two scans would otherwise compare as identical.
        raise UnreadablePdf(f"{name} has no readable text. If it is a scan, run text recognition (OCR) first.")
    return pages


def _png(page):
    return page.get_pixmap(matrix=fitz.Matrix(DPI / 72, DPI / 72)).tobytes("png")


def _line_boxes(page):
    """Where each whole line is. A plain text search would also mark the changed line's words inside
    unchanged lines, such as a line that only says "insured."."""
    boxes = {}
    for block in page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"]:
        for line in block.get("lines", []):
            text = "".join(span["text"] for span in line["spans"]).strip()
            boxes.setdefault(text, []).append(fitz.Rect(line["bbox"]))
    return boxes


def _find(page, lines, text, nth):
    boxes = lines.get(text, [])
    if nth < len(boxes):
        return [boxes[nth]]
    # Without a whole line to match, one or two characters would be found all over the page.
    return page.search_for(text) if len(text) >= 3 else []


def draw_page(doc, index, highlights):
    """The page as PNG bytes: plain, and with its changed lines marked (None without changes)."""
    page = doc[index]
    plain = _png(page)
    if not highlights:
        return plain, None
    # Find every line first: drawing on the page changes what is searched.
    lines = _line_boxes(page)
    marks = [(rect, kind) for text, nth, kind in highlights if text.strip()
             for rect in _find(page, lines, text.strip(), nth)]
    for rect, kind in marks:
        page.draw_rect(rect, color=None, fill=COLORS[kind], fill_opacity=0.35, overlay=True)
    return plain, _png(page) if marks else None
