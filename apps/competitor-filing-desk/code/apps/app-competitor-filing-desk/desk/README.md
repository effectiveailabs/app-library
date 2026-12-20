# {{title}} operating package

This package is what the desk's agent works from. The app bundles it, filled in
from manifest.json, and the agent reads it with `read_desk_doc`. Edit the files
in the app's `desk/` folder, not the generated copy.

One Markdown-backed archive covers {{laneCount}} in {{geography}}:
{{laneLabels}}. Competitors only: {{customer}}'s own filings are excluded
entirely. Filing and nonfiling evidence, market regime, legal writer/program
identity, and lifecycle dates remain separate.

The package preserves one Markdown archive, typed lanes, canonical filing
appendices, the version 1 evidence ledger, and empty history scaffolds. It does
not seed issues, claims, runs, objections, watches, or runtime state.

A production run may idempotently write its single draft run record and draft
edition, through the app's `record_run` and `save_draft_edition` tools.
Publication, delivery, feedback, recipient, subscription, schedule, and
activation changes are not part of the package.

Cadence: {{cadence}}. Delivery is separate and human-approved.

Use [the newsletter contract](newsletter/README.md) and the exact
[draft-only SOP](sops/weekly-loop.md).
