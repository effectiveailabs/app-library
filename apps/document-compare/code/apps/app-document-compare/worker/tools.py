"""The agent's tools for reading comparisons and saving its coverage analysis."""
import json

import store

EFFECTS = ("broadens", "restricts", "clarifies", "editorial")
CLASSIFICATIONS = EFFECTS + ("new_form", "withdrawn")
MAX_TEXT = 4_000
TYPES = ("addition", "deletion", "modification")


async def _complete(app, comparison_id):
    row = await store.get_row(app, str(comparison_id))
    if not row or row["status"] == "uploading":
        raise ValueError("No comparison with that ID; call list_comparisons")
    if row["status"] != "complete":
        raise ValueError(f"This comparison is {row['status']}. {row['error'] or ''}".strip())
    return row


def _part(change, start):
    """The change with at most MAX_TEXT characters of each side, and where to go on if there are more."""
    sides = {side: change[side][start:start + MAX_TEXT] for side in ("original", "revised")}
    more = max(len(change["original"]), len(change["revised"])) > start + MAX_TEXT
    return {**change, **sides, **({"next_text_offset": start + MAX_TEXT} if more else {})}


def _text(args, key):
    value = str(args.get(key) or "").strip()
    if not value:
        raise ValueError(f"{key} is required")
    return value


async def call(name, args, app, user_id):
    if name == "list_comparisons":
        limit = max(1, min(int(args.get("limit") or 20), 100))
        return {"comparisons": [{k: v for k, v in row.items() if k not in ("created_by", "updated_at")}
                                for row in await store.list_all(app, limit)]}
    row = await _complete(app, args.get("comparison_id"))
    diff_data = await store.load_diff(app, row["id"])
    if diff_data is None:
        raise ValueError("This comparison has no stored result")
    changes = diff_data["changes"]

    if name == "get_comparison":
        return {
            **{k: row[k] for k in ("id", "doc_a_name", "doc_b_name", "change_count", "additions_count",
                                   "deletions_count", "modifications_count", "page_count_a", "page_count_b", "created_at")},
            "mode": diff_data["mode"],
            "skipped_pages_a": diff_data["skipped_pages_a"],
            "skipped_pages_b": diff_data["skipped_pages_b"],
            "annotated_changes": sum(1 for change in changes if change.get("explanation")),
            "coverage_impact": json.loads(row["coverage_impact"]) if row["coverage_impact"] else None,
            "filing_context": json.loads(row["filing_context"]) if row["filing_context"] else None,
        }

    if name == "get_changes":
        if args.get("change_id"):
            changes = [c for c in changes if c["id"] == args["change_id"]]
            if not changes:
                raise ValueError(f"No change {args['change_id']!r} in this comparison")
        if args.get("type") in TYPES:
            changes = [c for c in changes if c["type"] == args["type"]]
        if args.get("page"):
            changes = [c for c in changes if c["page"] == int(args["page"])]
        offset, limit = max(0, int(args.get("offset") or 0)), max(1, min(int(args.get("limit") or 40), 100))
        start = max(0, int(args.get("text_offset") or 0)) if args.get("change_id") else 0
        shown = [_part(c, start) for c in changes[offset:offset + limit]]
        return {"total": len(changes), "offset": offset, "changes": shown, "more": offset + limit < len(changes)}

    if name == "save_change_annotations":
        notes, known = [], {change["id"] for change in changes}
        for item in args.get("annotations") or []:
            if item.get("change_id") not in known:
                raise ValueError(f"No change {item.get('change_id')!r} in this comparison; nothing was saved")
            if item.get("coverage_effect") not in EFFECTS:
                raise ValueError(f"coverage_effect must be one of {', '.join(EFFECTS)}; nothing was saved")
            notes.append({"change_id": item["change_id"], "coverage_effect": item["coverage_effect"],
                          "explanation": _text(item, "explanation")[:1000]})
        if not 1 <= len(notes) <= 50:
            raise ValueError("Send 1 to 50 annotations in one call")
        await store.save_annotations(app, row["id"], notes, user_id)
        return {"saved": len(notes)}

    if name == "save_coverage_impact":
        if args.get("classification") not in CLASSIFICATIONS:
            raise ValueError(f"classification must be one of {', '.join(CLASSIFICATIONS)}")
        await store.save_json(app, row["id"], "coverage_impact", {
            "classification": args["classification"], "rationale": _text(args, "rationale"),
            "material_changes": args.get("material_changes") or [], "sources": args.get("sources") or []})
        return {"saved": True}

    if name == "save_filing_context":
        context = {key: args[key] for key in ("form_identity", "state_approval", "objections", "comparison_note")
                   if args.get(key)}
        if not context:
            raise ValueError("Give at least one of form_identity, state_approval, objections or comparison_note")
        await store.save_json(app, row["id"], "filing_context", context)
        return {"saved": True}

    raise ValueError(f"Unknown tool: {name}")
