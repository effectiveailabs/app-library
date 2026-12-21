"""Checks on the desk's archive and the agent's tools, against the demo's in-memory database.

    python3 -m unittest discover tests
"""
import asyncio
import json
import sys
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "demo"))
import server  # noqa: E402

backend = server._load_backend()
import store  # noqa: E402


def run(coro):
    return asyncio.run(coro)


def new_app():
    return types.SimpleNamespace(APP_ID="app-test", identity={"userId": "u1"}, DB=server._Database(),
                                 BLOBS=server._Files(), effective=server._Effective())


def tool(app, name, **args):
    return run(backend.call_tool(name, args, app, app.identity))


class Drafts(unittest.TestCase):
    def test_saving_the_same_issue_again_replaces_the_draft(self):
        app = new_app()
        tool(app, "save_draft_edition", issue_number=3, title="First try", content_md="# One")
        saved = tool(app, "save_draft_edition", issue_number=3, title="Second try", content_md="# Two")
        self.assertEqual((saved["title"], saved["content_md"], saved["status"]), ("Second try", "# Two", "draft"))
        self.assertEqual(len(tool(app, "list_editions")["editions"]), 1)

    def test_saving_returns_a_published_issue_to_draft(self):
        app = new_app()
        tool(app, "save_draft_edition", issue_number=1, title="Week", content_md="# Week")
        tool(app, "set_edition_status", issue_number=1, status="published")
        self.assertEqual(tool(app, "save_draft_edition", issue_number=1, title="Week", content_md="# Fix")["status"],
                         "draft")


class Publishing(unittest.TestCase):
    def test_an_issue_can_be_published_and_returned_to_draft(self):
        app = new_app()
        tool(app, "save_draft_edition", issue_number=1, title="Week", content_md="# Week")
        self.assertEqual(tool(app, "set_edition_status", issue_number=1, status="published")["status"], "published")
        self.assertEqual(tool(app, "set_edition_status", issue_number=1, status="draft")["status"], "draft")
        with self.assertRaises(ValueError):
            tool(app, "set_edition_status", issue_number=9, status="published")


class Runs(unittest.TestCase):
    def test_a_retry_with_the_same_session_and_window_updates_the_same_run(self):
        app = new_app()
        first = tool(app, "record_run", session_id="s1", window="2026-12-07/2026-12-13", stats={"candidates": 37})
        tool(app, "save_draft_edition", issue_number=2, title="Week", content_md="# Week")
        done = tool(app, "record_run", session_id="s1", window="2026-12-07/2026-12-13", status="succeeded",
                    issue_number=2, stats={"qualified": 4})
        self.assertEqual(done["id"], first["id"])
        self.assertEqual(done["stats"], {"candidates": 37, "qualified": 4, "window": "2026-12-07/2026-12-13"})
        self.assertIsNotNone(done["finished_at"])
        self.assertEqual(len(tool(app, "list_runs")["runs"]), 1)

    def test_a_new_window_starts_a_new_run(self):
        app = new_app()
        tool(app, "record_run", session_id="s1", window="2026-11-30/2026-12-06")
        tool(app, "record_run", session_id="s1", window="2026-12-07/2026-12-13")
        self.assertEqual(len(tool(app, "list_runs")["runs"]), 2)

    def test_a_run_cannot_point_at_an_issue_that_was_never_saved(self):
        with self.assertRaises(ValueError):
            tool(new_app(), "record_run", session_id="s1", window="w", status="succeeded", issue_number=9)


class Package(unittest.TestCase):
    def test_the_agent_can_list_and_read_the_desk_package(self):
        app = new_app()
        docs = tool(app, "read_desk_doc")["docs"]
        self.assertIn("sops/weekly-loop.md", docs)
        self.assertIn("newsletter/lanes/liquor-bars.md", docs)
        roster = tool(app, "read_desk_doc", path="newsletter/roster.md")["text"]
        self.assertIn("NOT ILIKE '%harborline%'", roster)
        self.assertIn("'%liquor%'", roster)
        with self.assertRaises(ValueError):
            tool(app, "read_desk_doc", path="../manifest.json")

    def test_every_listed_tool_is_served(self):
        names = [t["name"] for t in json.loads((ROOT / "mcp" / "tools.json").read_text())]
        app = new_app()
        for name in names:
            try:
                tool(app, name)
            except ValueError as error:
                self.assertNotIn("Unknown tool", str(error))
            except KeyError:
                pass  # a required argument is missing, so the tool exists


if __name__ == "__main__":
    unittest.main()
