"""Checks on comparing, on who can do what, and on the agent's tools, against the demo's stand-ins.

    python3 -m unittest discover tests      (needs PyMuPDF: pip install -r demo/requirements.txt)
"""
import asyncio
import json
import sys
import types
import unittest
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "demo"))
import server  # noqa: E402

backend = server.load_backend()
import diff  # noqa: E402
import fitz  # noqa: E402
import store  # noqa: E402


def run(coro):
    return asyncio.run(coro)


def pdf(*pages, **save):
    doc = fitz.open()
    for text in pages:
        doc.new_page().insert_text((72, 72), text)
    return doc.tobytes(**save)


def get(app, path, method="GET", body=b""):
    answer = run(server.call(backend, app, method, path, body))
    is_json = answer.headers["content-type"] == "application/json"
    return answer.status, json.loads(answer.body) if is_json else answer.body


def compare(app, a, b, **options):
    comparison_id = run(server.upload(backend, app, "a.pdf", a, "b.pdf", b, **options))
    return get(app, f"/api/comparisons/{comparison_id}")[1]


def as_user(app, user_id):
    return types.SimpleNamespace(**{**vars(app), "identity": {"userId": user_id}})


class Diff(unittest.TestCase):
    def test_full_text_changes_keep_the_page_they_are_on(self):
        result = diff.compute_diff(["one\ntwo", "three\nfour"], ["one\ntwo\nthree", "4"], full_text=True)
        self.assertEqual([(c["type"], c["page"], c["original"], c["revised"]) for c in result["changes"]],
                         [("modification", 2, "four", "4")])
        self.assertEqual((result["highlights_a"], result["highlights_b"], result["total_pages"]),
                         ({1: [("four", 0, "modification")]}, {1: [("4", 0, "modification")]}, 2))

    def test_full_text_drops_copyright_notices_but_not_clauses_that_mention_iso(self):
        notice = "Includes copyrighted material of Insurance Services Office, Inc., with its permission."
        clause = "We exclude losses under Insurance Services Office form CG 21 {}."
        result = diff.compute_diff([clause.format("00") + "\n" + notice], [clause.format("47")], full_text=True)
        self.assertEqual([(c["original"], c["revised"]) for c in result["changes"]],
                         [(clause.format("00"), clause.format("47"))])

    def test_one_change_among_many_repeated_lines_is_one_change(self):
        page = "\n".join(["Limit 100"] * 25)
        result = diff.compute_diff([page] * 10, [page] * 4 + [page.replace("100", "200", 1)] + [page] * 5, full_text=True)
        self.assertEqual([(c["original"], c["revised"]) for c in result["changes"]], [("Limit 100", "Limit 200")])

    def test_document_text_cannot_add_markup_to_the_redline(self):
        result = diff.compute_diff(["<script>x</script>"], ["<img src=x>"])
        self.assertEqual(result["redline_html"],
                         "<del>&lt;script&gt;x&lt;/script&gt;</del><br>\n<ins>&lt;img src=x&gt;</ins>")


class Comparisons(unittest.TestCase):
    def setUp(self):
        self.app = server.new_app(backend, "u1")

    def test_compares_and_draws_marked_and_plain_pages(self):
        got = compare(self.app, pdf("Same words", "Old words here"), pdf("Same words", "New words here"))
        self.assertEqual((got["status"], got["change_count"], got["modifications_count"]), ("complete", 1, 1))
        image = lambda page, clean: get(self.app, f"/api/comparisons/{got['id']}/pages/a/{page}?clean={clean}")[1]
        self.assertTrue(image(1, 0).startswith(b"\x89PNG"))
        self.assertNotEqual(image(1, 0), image(1, 1))
        self.assertEqual(image(0, 0), image(0, 1))
        self.assertEqual(get(self.app, f"/api/comparisons/{got['id']}/pages/a/2")[0], 404)
        self.assertFalse([key for key in self.app.BLOBS if "document" in key], "the uploaded PDFs are not kept")

    def test_marks_only_the_changed_line_not_its_words_elsewhere(self):
        import pdf as pages
        doc = fitz.open(stream=pdf("We pay any insured.\ninsured."), filetype="pdf")
        boxes = [d["rect"] for d in (pages.draw_page(doc, 0, [("insured.", 0, "deletion")]), doc[0].get_drawings())[1]]
        self.assertEqual(len(boxes), 1)

    def test_marks_a_changed_line_of_one_or_two_characters(self):
        import pdf as pages
        doc = fitz.open(stream=pdf("Limit 100\n10"), filetype="pdf")
        pages.draw_page(doc, 0, [("10", 0, "modification")])
        self.assertEqual(len(doc[0].get_drawings()), 1)

    def test_marks_only_the_copy_of_a_repeated_line_that_changed(self):
        import pdf as pages
        old, new = "First limit\n100\nSecond limit\n100", "First limit\n100\nSecond limit\n200"
        doc = fitz.open(stream=pdf(old), filetype="pdf")
        texts = pages.page_texts(doc, "a.pdf")
        marked = diff.compute_diff(texts, [new + "\n"])["highlights_a"][0]
        pages.draw_page(doc, 0, marked)
        second = doc[0].search_for("100")[1]
        self.assertEqual([d["rect"].contains(second.tl + (1, 3)) for d in doc[0].get_drawings()], [True])

    def test_deleting_after_a_job_died_leaves_no_files(self):
        import pdf as pages
        self.app.jobs = types.SimpleNamespace(send=lambda *a, **k: asyncio.sleep(0))
        got = compare(self.app, pdf("Old", "Same"), pdf("New", "Same"))
        draw = unittest.mock.patch.object(pages, "draw_page", side_effect=[(b"png", b"png"), MemoryError()])
        with draw, self.assertRaises(MemoryError):
            run(backend.run_job("compare", {"comparisonId": got["id"]}, self.app, self.app.identity))
        self.assertTrue([key for key in self.app.BLOBS if "/pages/" in key])
        get(self.app, f"/api/comparisons/{got['id']}", "DELETE")
        self.assertEqual(dict(self.app.BLOBS), {})

    def test_a_scan_fails_instead_of_comparing_as_identical(self):
        got = compare(self.app, pdf(""), pdf(""))
        self.assertEqual(got["status"], "failed")
        self.assertIn("no readable text", got["error"])

    def test_a_password_protected_pdf_fails_with_the_reason(self):
        locked = pdf("Words", encryption=fitz.PDF_ENCRYPT_AES_256, user_pw="x", owner_pw="y")
        self.assertIn("password protected", compare(self.app, locked, pdf("Words"))["error"])

    def test_pages_left_out_are_reported(self):
        got = compare(self.app, pdf("", "Words"), pdf("Words"))
        self.assertEqual((got["change_count"], got["diff_data"]["skipped_pages_a"]), (0, [1]))

    def test_rejects_a_file_that_is_not_a_pdf(self):
        _, made = get(self.app, "/api/comparisons", "POST", {"name_a": "a", "name_b": "b"})
        self.assertEqual(get(self.app, f"/api/comparisons/{made['id']}/documents/a", "PUT", b"aGVsbG8=")[0], 400)

    def test_teammates_can_read_but_only_the_creator_can_delete(self):
        got = compare(self.app, pdf("Old"), pdf("New"))
        path, mate = f"/api/comparisons/{got['id']}", as_user(self.app, "u2")
        self.assertEqual((got["can_delete"], get(mate, path)[1]["can_delete"]), (True, False))
        self.assertEqual(get(mate, path, "DELETE")[0], 403)
        self.assertEqual(get(self.app, path, "DELETE")[0], 200)
        self.assertEqual((get(self.app, path)[0], dict(self.app.BLOBS)), (404, {}))

    def test_a_job_that_runs_again_changes_nothing(self):
        got = compare(self.app, pdf("Old"), pdf("New"))
        run(backend.run_job("compare", {"comparisonId": got["id"]}, self.app, self.app.identity))
        self.assertEqual(get(self.app, f"/api/comparisons/{got['id']}")[1], got)

    def test_a_job_finishing_after_a_delete_leaves_no_files(self):
        app = self.app
        real, app.jobs = app.jobs, types.SimpleNamespace(send=lambda *a, **k: asyncio.sleep(0))
        got = compare(app, pdf("Old"), pdf("New"))
        self.assertEqual(got["status"], "processing")

        async def delete_midway():
            complete = store.complete

            async def deleted_first(*args):
                await store.delete(app, await store.get_row(app, got["id"]))
                return await complete(*args)
            store.complete = deleted_first
            try:
                await real.send("compare", {"comparisonId": got["id"]})
            finally:
                store.complete = complete
        run(delete_midway())
        self.assertEqual(dict(app.BLOBS), {})


class Tools(unittest.TestCase):
    def test_annotations_show_on_their_change_and_unknown_changes_save_nothing(self):
        app = server.new_app(backend, "u1")
        got = compare(app, pdf("Old"), pdf("New"))
        call = lambda *ids: run(backend.call_tool("save_change_annotations", {
            "comparison_id": got["id"], "annotations": [
                {"change_id": i, "explanation": "Narrower.", "coverage_effect": "restricts"} for i in ids]}, app, app.identity))
        change = lambda: get(app, f"/api/comparisons/{got['id']}")[1]["diff_data"]["changes"][0]
        with self.assertRaises(ValueError):
            call("c1", "c99")
        self.assertNotIn("explanation", change())
        call("c1")
        self.assertEqual((change()["explanation"], change()["coverage_effect"]), ("Narrower.", "restricts"))

    def test_the_agent_can_read_all_of_a_long_change(self):
        import tools
        app = server.new_app(backend, "u1")
        got = compare(app, pdf("Old"), pdf("A new and longer exclusion"))
        text, args = "", {"comparison_id": got["id"], "change_id": "c1"}
        with unittest.mock.patch.object(tools, "MAX_TEXT", 10):
            while True:
                change = run(backend.call_tool("get_changes", args, app, app.identity))["changes"][0]
                text += change["revised"]
                if "next_text_offset" not in change:
                    break
                args["text_offset"] = change["next_text_offset"]
        self.assertEqual(text, "A new and longer exclusion")


if __name__ == "__main__":
    unittest.main()
