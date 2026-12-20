# Tracking specification

Version 1. This is editorial memory; reader feedback that changes behavior must
append a dated diff to the feedback log below.

## Window and signals

The planned weekly window is the previous Monday through Sunday. On-demand
runs use an explicitly recorded window.

1. `new filing`: `submission_date` is in the window.
2. `disposition`: `disposition_date` is in the window.
3. `new objection letter`: `objection_date` is in the window, with one event
   per distinct objection record.
4. `resolved objection thread`: document evidence establishes resolution and
   its resolution event date is in the window. `response_date` alone is not
   enough.
5. Nonfiling market events use the verified event date and artifact evidence.

Submission and disposition can overlap. Count both categories and disclose the
overlap. Disposition subtypes reconcile to the disposition total. Never use a
status-change date as a substitute for a submission, disposition, objection,
or resolution date.

Every count uses its own typed predicate over validated market-role filing
event groups:

- new filings: `event_type = "new filing"` and submission date in window;
- dispositions: `event_type = "disposition"`, disposition date in window, and
  normalized outcome in `APPROVED`, `FILED`, `ACKNOWLEDGED`,
  `INFORMATIONAL`, `WITHDRAWN`, or `REJECTED`;
- new objection letters: `event_type = "new objection letter"` and
  `objection_date` in window;
- resolved threads: `event_type = "resolved objection thread"` and a
  document-proven resolution date in window;
- overlap: distinct filings having both a qualified new-filing event and a
  qualified disposition event in the window.

Never count candidate query rows. Multiple sources for one event count once;
multiple distinct objection events on one filing count separately. Exclude
benchmark event groups from competitive counts.

## Standing rules

1. Every material claim carries a real filing or artifact locator, document
   filename, and page or exhibit.
2. Filing activity, cited filings, ledger filing records, and week-count
   categories reconcile before a draft is reviewable.
3. Count filing events only when the event predicate is met. References create
   no event count. Observed nonfiling events are reported separately.
4. Deduplicate multiple sources for one event with stable `event_id`, not by
   tracking number. Reconcile the filing-event multiset. Conflicting event
   type/date/summary values and duplicate identical activity rows fail
   validation.
5. Reject undeclared lanes, invalid locators, duplicate item IDs, duplicate
   source/event pairs, and unsupported event types or regimes.
6. Keep legal writer, program/operator, primary/excess, market regime, state,
   product form, and each lifecycle date separate.
7. {{customer}} is excluded entirely. No filing, story, count, research, or
   court item about {{customerLegalName}} or any {{customer}} affiliate appears
   in an issue; readers already know their own activity.
8. No absence, trend, acceleration, or market-total claim comes from a sample,
   keyword candidates, sparse E&S evidence, or unbootstrapped memory.
9. Corrections are made in place and logged in [loop memory](loop-memory.md).
10. Final copy QA may not change facts, qualifications, citations,
    frontmatter, identifiers, URLs, data, or appendix grammar.
11. Derive each `### Lane activity` row from distinct market-role filing event
    IDs in that lane. The lane rows must sum to the corresponding aggregate
    `**Week counts:**` categories.
12. Preserve screening and source limitations in `### Coverage details`.
    Distinguish screened candidates, selected qualifying filings, exclusions,
    and whether excluded-candidate decisions have a retained auditable log.
13. Regression QA must check the actual stored edition, not only a synthetic
    fixture. Validate section labels, ordered-list story grouping, per-lane
    counts, visible coverage details, filing links, and hidden appendices.
14. Reader prose is plain English. Methodology words (window, cohort,
    candidate, qualifying, ledger, TOI) stay in `### Coverage details` and
    the machine appendices.
15. A quiet lane gets one plain sentence and, where true, notes that many
    named competitors write surplus lines and file little publicly.

## Feedback log

Empty. Append a dated entry for every reader request that changes behavior.
