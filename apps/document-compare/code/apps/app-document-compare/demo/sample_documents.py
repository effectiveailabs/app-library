"""Fictional policy forms for the local sample, drawn as PDFs when the demo starts.

The insurer, form numbers and filings do not exist. Edit the text here to try other changes.
"""
import textwrap

import fitz  # PyMuPDF

ANALYSED = "HL 21 40 Assault Exclusion (03 24).pdf"

HARBOR_LIGHT = "Harbor Light Mutual (fictional sample)"
NORTHPASS = "Northpass Specialty (fictional sample)"

_EXCLUSION_2024 = [[
    "# ASSAULT OR BATTERY EXCLUSION",
    "HL 21 40 03 24",
    "THIS ENDORSEMENT CHANGES THE POLICY. PLEASE READ IT CAREFULLY.",
    "This endorsement modifies insurance provided under the Commercial General Liability Coverage Part.",
    "## A. Exclusion",
    "This insurance does not apply to bodily injury or property damage arising out of an intentional assault or battery committed by any insured or any employee of any insured.",
    "## B. Failure to prevent",
    "This exclusion also applies to any claim that an insured failed to prevent or suppress an assault or battery at the described premises.",
    "## C. Exception",
    "This exclusion does not apply to bodily injury resulting from the use of reasonable force to protect persons or property.",
], [
    "## D. Defense costs",
    "We will pay defense costs for a suit that is excluded only in part, up to $50,000. Defense costs paid under this provision do not reduce the limits of insurance.",
    "## E. Notice",
    "You must notify us of any assault or battery at the described premises within 30 days of the date you learn of it.",
    "## F. Definitions",
    "Assault means an act that places another person in reasonable fear of harmful contact.",
    "Battery means harmful or offensive physical contact with another person.",
    "All other terms and conditions of this policy remain unchanged.",
]]

_EXCLUSION_2026 = [[
    "# ASSAULT OR BATTERY EXCLUSION",
    "HL 21 40 09 26",
    "THIS ENDORSEMENT CHANGES THE POLICY. PLEASE READ IT CAREFULLY.",
    "This endorsement modifies insurance provided under the Commercial General Liability Coverage Part.",
    "## A. Exclusion",
    "This insurance does not apply to bodily injury or property damage arising out of any actual or alleged assault or battery committed by any person.",
    "## B. Failure to prevent",
    "This exclusion also applies to any claim that an insured failed to prevent or suppress an assault or battery at the described premises.",
    "This includes any claim of negligent hiring, training or supervision.",
    "## C. Exception",
    "This exclusion does not apply to bodily injury resulting from the use of reasonable force to protect persons or property.",
], [
    "## D. Notice",
    "You must notify us of any assault or battery at the described premises within 60 days of the date you learn of it.",
    "## E. Definitions",
    "Assault means an act that places another person in reasonable fear of harmful contact.",
    "Battery means harmful or offensive physical contact with another person.",
    "All other terms and conditions of this policy remain unchanged.",
]]

_LIQUOR = [[
    "# LIQUOR LIABILITY LIMITATION",
    "HL 24 07 01 25",
    "This endorsement modifies insurance provided under the Commercial General Liability Coverage Part.",
    "## A. Limitation",
    "The most we will pay for all damages arising out of the sale or service of alcoholic beverages is $250,000 in any policy period.",
    "## B. Training",
    "Every person who serves alcoholic beverages must complete server training within 60 days of hire.",
    "All other terms and conditions of this policy remain unchanged.",
]]

_LIQUOR_OTHER = [[
    "# AMENDMENT OF LIQUOR LIABILITY COVERAGE",
    "NP 88 12 06 25",
    "This endorsement modifies insurance provided under the Commercial General Liability Coverage Part.",
    "## 1. Conditions of coverage",
    "Coverage applies only if the insured holds a valid license to sell alcoholic beverages on the date of loss.",
], [
    "## 2. Limit",
    "The most we will pay for all damages arising out of the sale or service of alcoholic beverages is $500,000 in any policy period.",
    "## 3. Training",
    "Every person who serves alcoholic beverages must complete server training within 60 days of hire.",
    "All other terms and conditions of this policy remain unchanged.",
]]


def _pdf(pages, insurer=HARBOR_LIGHT):
    doc = fitz.open()
    for number, blocks in enumerate(pages, 1):
        page, y = doc.new_page(width=612, height=792), 84
        for block in blocks:
            title, heading = block.startswith("# "), block.startswith("## ")
            size = 15 if title else 11
            font = "tibo" if title or heading else "tiro"
            y += 10 if heading else 0
            for line in textwrap.wrap(block.lstrip("# "), 62 if title else 84):
                page.insert_text((72, y), line, fontname=font, fontsize=size)
                y += size * 1.45
            y += 7
        page.insert_text((72, 750), insurer, fontname="tiro", fontsize=8)
        page.insert_text((490, 750), f"Page {number} of {len(pages)}", fontname="tiro", fontsize=8)
    return doc.tobytes()


def comparisons():
    """(original name, original PDF, revised name, revised PDF, compare as full text), oldest first."""
    old, new, liquor = _pdf(_EXCLUSION_2024), _pdf(_EXCLUSION_2026), _pdf(_LIQUOR)
    return [
        ("HL 24 07 Liquor Limitation (01 25).pdf", liquor, "HL 24 07 Liquor Limitation - filed copy.pdf", liquor, False),
        ("HL 24 07 Liquor Limitation (01 25).pdf", liquor, "NP 88 12 Liquor Amendment (06 25).pdf", _pdf(_LIQUOR_OTHER, NORTHPASS), True),
        (ANALYSED, old, "HL 21 40 Assault Exclusion (09 26).pdf", new, False),
    ]


# (words in the change, coverage effect, explanation): what the agent would save for each change.
_NOTES = [
    ("any actual or alleged", "restricts", "The exclusion now reaches any actual or alleged assault by anyone, not only intentional acts by insureds and employees."),
    ("negligent hiring", "restricts", "Claims framed as negligent hiring, training or supervision are now excluded too."),
    ("Defense costs", "restricts", "The $50,000 of defense costs for partly excluded suits is gone."),
    ("60 days", "broadens", "Insureds have 60 days instead of 30 to report an incident."),
]


def analysis(changes):
    """The agent's tool calls for the analysed sample, given its changes."""
    def note(change):
        text = " ".join((change["original"] + " " + change["revised"]).split())
        for words, effect, explanation in _NOTES:
            if words in text:
                return effect, explanation
        return "editorial", "Updates numbering or the edition date; coverage does not change."

    yield "save_change_annotations", {"annotations": [
        {"change_id": c["id"], "coverage_effect": note(c)[0], "explanation": note(c)[1]} for c in changes]}
    yield "save_coverage_impact", {
        "classification": "restricts",
        "rationale": "The 2026 edition turns a narrow exclusion for intentional acts by insureds into a broad one for any "
                     "assault or battery by anyone, adds negligent supervision claims, and removes the defense cost "
                     "provision. The longer notice period is a small improvement that does not offset these.",
        "material_changes": [
            "The exclusion applies to any actual or alleged assault or battery, whoever commits it.",
            "Negligent hiring, training and supervision claims are excluded.",
            "The $50,000 defense cost provision is removed.",
            "The notice period grows from 30 to 60 days."],
        "sources": [{"type": "explanatory_memo", "serff": "HLMU-100000002", "pages": [2, 3]}]}
    yield "save_filing_context", {
        "form_identity": {"form_number": "HL 21 40", "form_name": "Assault or Battery Exclusion", "edition_a": "03 24",
                          "edition_b": "09 26", "supersedes": "HL 21 40 03 24", "mandatory": False,
                          "filing_designation": "HL-2026-GL-FORMS (fictional)"},
        "state_approval": {"approved": ["AZ", "CO", "GA", "OH", "TX"], "pending": ["FL", "NC"], "disapproved": ["NY"]},
        "objections": [{"state": "NY", "tracking": "HLMU-100000003", "date": "2026-10-14", "category": "Coverage breadth",
                        "quote": "Explain how the revised exclusion applies to an insured who did not take part in the assault.",
                        "carrier_response": "The company is preparing a revised exception for innocent insureds."}]}
