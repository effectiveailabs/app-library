"""The "compare" job: read both PDFs, compare them, draw every page and store the result.

A job may run more than once for one comparison. Every key and change ID is the same each time, and
the last statement only completes a comparison that is still processing, so a repeat is harmless.
"""
import base64
import json

import diff
import store


async def run(app, comparison_id):
    row = await store.get_row(app, comparison_id)
    if not row or row["status"] != "processing":
        return
    await store.touch(app, comparison_id)
    import pdf  # native code: only where jobs run

    try:
        result, counts = await _compare(app, row, pdf)
    except pdf.UnreadablePdf as error:
        await store.fail(app, comparison_id, str(error))
        return
    await store.put_text(app, store.diff_key(comparison_id), json.dumps(result, ensure_ascii=False))
    if await store.complete(app, comparison_id, counts):
        await store.delete_documents(app, comparison_id)
    elif not await store.get_row(app, comparison_id):
        # Deleted while this ran: leave nothing behind.
        await store.delete_files(app, comparison_id, counts["page_count_a"], counts["page_count_b"])


async def _compare(app, row, pdf):
    docs, texts, pages = {}, {}, {}
    for side in ("a", "b"):
        name = row[f"doc_{side}_name"]
        encoded = await store.get_text(app, store.document_key(row["id"], side))
        if encoded is None:
            raise pdf.UnreadablePdf(f"{name} was not uploaded completely. Start the comparison again.")
        try:
            data = base64.b64decode(encoded, validate=True)
        except ValueError as error:
            raise pdf.UnreadablePdf(f"{name} could not be read as a PDF.") from error
        docs[side] = pdf.open_pdf(data, name)
        texts[side] = pdf.page_texts(docs[side], name)
        pages[side] = diff.content_pages(texts[side])

    result = diff.compute_diff([texts["a"][i] for i in pages["a"]], [texts["b"][i] for i in pages["b"]],
                               full_text=bool(row["full_text"]))
    await store.set_page_counts(app, row["id"], len(pages["a"]), len(pages["b"]))
    for side in ("a", "b"):
        highlights = result.pop(f"highlights_{side}")
        for shown, index in enumerate(pages[side]):
            plain, marked = pdf.draw_page(docs[side], index, highlights.get(shown))
            await _put_png(app, store.page_key(row["id"], side, shown, clean=True), plain)
            if marked:
                await _put_png(app, store.page_key(row["id"], side, shown, clean=False), marked)
        result[f"page_count_{side}"] = len(pages[side])
        # Pages left out because they hold no text or only copyright notices. The viewer says so.
        result[f"skipped_pages_{side}"] = [i + 1 for i in range(len(texts[side])) if i not in pages[side]]
    kinds = [change["type"] for change in result["changes"]]
    return result, {
        "change_count": len(kinds),
        "additions_count": kinds.count("addition"),
        "deletions_count": kinds.count("deletion"),
        "modifications_count": kinds.count("modification"),
        "page_count_a": result["page_count_a"],
        "page_count_b": result["page_count_b"],
    }


async def _put_png(app, key, png):
    # A job's file storage holds text only, so page images are stored as base64.
    await store.put_text(app, key, base64.b64encode(png).decode("ascii"))
