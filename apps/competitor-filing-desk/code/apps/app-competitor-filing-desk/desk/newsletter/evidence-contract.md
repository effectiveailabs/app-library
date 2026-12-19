# Evidence contract

Schema version: 1.

## Edition metadata

Frontmatter must contain inline JSON with declared lanes:

```yaml
lanes: {{lanesInline}}
```

Allowed values are {{laneIds}}.
Declare every lane in every issue, including a quiet lane.

Frontmatter `date` is the edition date and supplies the reader H2.
`retrieval_cutoff` is independent coverage metadata and may differ from the
edition date. Never derive the edition date from `created_at` or
`retrieval_cutoff`.

## Evidence ledger

The final hidden appendix is exactly:

~~~markdown
### Evidence ledger
```json
{"schema_version":1,"items":[]}
```
~~~

Each item requires:

- `id`: stable unique source-record ID;
- `event_id`: stable ID shared by sources supporting one event;
- `lane`: a declared lane;
- `source_kind`: `filing` or `artifact`;
- exactly one valid locator: `filing_tracking_number`, or real UUID
  `artifact_id` with optional positive integer `artifact_page`;
- `event_type`: `new filing`, `disposition`, `new objection letter`,
  `resolved objection thread`, `launch`, `expansion`, `withdrawal`,
  `regulatory decision`, `market update`, or `reference`;
- `event_date`: `YYYY-MM-DD`;
- `market_regime`: `admitted`, `es`, or `unknown`;
- `evidence_role`: `market` (this desk uses no `benchmark` items, because
  {{customer}}'s own filings are excluded);
- `source_label` and `summary`;
- `provenance`: object with optional `url`, required `retrieved_at`
  (`YYYY-MM-DD`), and optional `document` and `page`.

Optional fields are `legal_writer`, `program`, and `state`. Every lane covers
{{geography}}. `product_form` is not used by this desk and is rejected. Omit unverified identities;
do not infer them from carrier names, prefixes, or prose.

All source items in one event group must use the same `event_type`,
`event_date`, and `summary`. Put source-specific detail in `provenance`.
Every filing event group contains at least one `source_kind: filing` item;
artifact-only groups are never filing events. Every nonfiling observed event
group contains at least one artifact source. `reference` rows support analysis
but are not event groups.

## Canonical filing appendices

`### Filing activity` uses one single-line bullet per qualifying filing event:

```markdown
- new filing: TRACKING — Source label · State — Summary
- disposition: TRACKING — APPROVED · State — Summary
- new objection letter: TRACKING — Source label · State — Summary
- resolved objection thread: TRACKING — Resolution · State — Summary
```

`### Cited filings` uses one bullet per unique tracking number in
first-appearance order:

```markdown
- TRACKING — summary
- TRACKING (reference) — summary
```

Every filing-activity and cited tracking number must have typed ledger
evidence. One activity row represents one filing event group. Reject duplicate
identical activity rows. Distinct objection events on the same filing remain
distinct when their event summary or date differs; reconcile the event
multiset rather than deduplicating by tracking number. Source rows supporting
the same event share its stable `event_id`.

Only genuine qualifying filing events appear in filing-category counts.
`reference` sources create no event counts. Artifact events are shown as
observed nonfiling events, separately from filing counts and with coverage
limitations. Benchmark events remain visibly labeled but are excluded from
competitive counts. Story count is editorial and distinct from both.

## Required count lines

Render all four filing categories, including zeros:

```markdown
**Week counts:** N new filings · N dispositions · N new objection letters · N objection threads resolved
```

Render overlap even when zero:

```markdown
Overlap: N filings submitted and disposed in this window.
```

When dispositions are greater than zero, render `Dispositions:` with only
nonzero subtypes from `APPROVED`, `FILED`, `ACKNOWLEDGED`, `INFORMATIONAL`,
`WITHDRAWN`, and `REJECTED`, for example:

```markdown
Dispositions: 2 APPROVED, 1 WITHDRAWN
```

Subtype totals must equal the disposition total in both directions; no other
normalized outcome is valid.

Any producer or UI agent that creates, validates, or renders an edition must
implement this same frontmatter, count-line, activity-row, citation-row, event,
and source contract without an alternate grammar.

## Reader presentation contract

- The reporting window is the H1; frontmatter `date` is the edition-date H2.
- `### Lead stories` is one ordered list of bold filing-highlight headlines.
  Every continuation paragraph is indented four spaces.
- Qualified artifact-only observations appear under `### Market research`
  (omitted when there are none),
  never in filing-event counts.
- `### Lane activity` reports new filings, dispositions, new objection
  letters, and resolved objection threads for each declared lane, derived from
  distinct market-role filing event IDs.
- `### Coverage details` reports candidate screening and selection totals,
  exclusion limitations, nonfiling research bounds, and availability limits.
- A render-level regression check must use the actual stored edition and
  verify these reader sections together with filing links and hidden machine
  appendices.

## Validation

Reject an issue for duplicate item IDs, duplicate source/event pairs,
duplicate identical activity rows, conflicting event type/date/summary within
one event, invalid or dual locators, fabricated IDs, invalid dates/enums,
artifact pages without artifact IDs, undeclared lanes, missing required source
kinds, filing appendix/ledger mismatches, or count/subtype/overlap failures.

Submission, disposition, objection, and resolution dates remain separate. A
response date alone cannot produce `resolved objection thread`. Benchmark
items remain factual but are excluded from competitive counts.
