# Issues

No editions are seeded. Editions live in the app, one per issue number:
`list_editions` and `get_edition` read them and `save_draft_edition` writes a draft.

Each issue declares every lane, including a quiet one, using inline JSON:

```yaml
lanes: {{lanesInline}}
```

The final hidden appendices are `### Filing activity`, `### Cited filings`,
and `### Evidence ledger`. The ledger is a fenced JSON object with
`{"schema_version":1,"items":[...]}` and must pass
[the evidence contract](../evidence-contract.md). Issues remain drafts until
evidence, locator, event, count, link, and machine-grammar checks pass.

Every issue includes the exact four-category `**Week counts:**` line and the
`Overlap:` line, including zeros. Include `Dispositions:` when dispositions
are nonzero. Use `- TRACKING (reference) — summary` for cited references.

The reader presentation uses the reporting window as H1 and frontmatter `date`
as the edition-date H2. `retrieval_cutoff` is independent coverage metadata
and may differ from the edition date; never derive the edition date from
`created_at` or `retrieval_cutoff`. Use numbered bold filing highlights under
`### Lead stories`, per-lane typed counts under `### Lane activity`, nonfiling
observations under `### Market research`, and source limitations under
`### Coverage details`. Regression QA checks the actual stored edition before
review.

Corrections are fixed in place and recorded in
[loop memory](../loop-memory.md); do not add revision logs to reader prose.
