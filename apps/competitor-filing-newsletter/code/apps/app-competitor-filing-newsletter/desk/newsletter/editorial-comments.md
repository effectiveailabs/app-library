# Editorial comments

The tracking specification owns what is tracked. This page owns how verified
material is selected and written.

## Selection lens

Every story must answer at least one:

- Does this change what {{customer}} might price, file, write, or say in its
  own {{laneLabels}} forms?
- Is this an early move by a named competitor that matters if it spreads?
- Is this a state question or rejection that {{customer}} could face on its own
  filings?

If none applies, the item does not run. Filing volume is not a story. Select
3–7 material stories total across the lanes only when supported; do not pad a
quiet issue or impose a per-lane or per-company quota. Within a lane, named
competitors come first.

## Reader voice

Write a plain-English briefing for {{audience}}. Each story has a plain
headline that says what happened, two or three short sentences on what
changed, and one sentence starting "Why it matters for {{customer}}:". Explain
filing terms the first time they appear, for example "the state accepted the
filing" or "the state asked the carrier questions". Keep one claim per sentence
where practical.

Never use methodology words in reader prose: half-open, in-window, cohort,
screening, candidate, qualifying, evidenced, ledger, TOI. Do not expose SQL,
workflow narration, or discovery counts outside `### Coverage details`.

A quiet lane gets one sentence, for example "No new filings in this line from
these carriers this week. Many of them write surplus lines and file little
publicly." Never claim that nothing happened in the market.

Name each source by carrier and filing, not "Source 1". Every link is absolute
on `{{tenantUrl}}` and opens in {{customer}}'s tenant.

Do not use “Act,” “Watch,” or “Don't overread” labels or standalone
advice callouts. Do not end each story with a standalone caveat paragraph.
Consolidate availability, methodology, and research limitations in collapsed
`### Coverage details`. Keep essential factual qualifiers such as proposed,
pending, requested, and filing-specific scope in the claim itself so the
article remains accurate without opening the disclosure.

Use the bundled
[Effective Writing Humanizer](../skills/effective-writing-humanizer/SKILL.md)
as final copy QA. It may improve prose but may not add positioning, change
insurance facts, remove required qualifications, or alter machine grammar.

## Issue structure

1. Reporting-window H1 and edition-date H2 from frontmatter `date`,
   `**Roster:**`, the exact four-category
   `**Week counts:**` line, required `Overlap:` line, and a `Dispositions:`
   line when dispositions are nonzero.
2. A short `**Scope:**` paragraph naming the lanes and the {{geography}}
   footprint.
3. `### Lead stories`, rendered as filing highlights, with one ordered list of
   3–7 bold headlines. Indent every continuation paragraph four spaces so each
   story remains one list item. Use plain factual prose without action or
   watch callouts, retaining material qualifications.
4. `### Lane activity`, with the four typed filing-event counts derived
   separately for every declared lane. Do not force a shared-state comparison.
5. `### Regulatory friction`, separating rating-significant from compliance
   hygiene.
6. `### Market research` for qualified nonfiling observations, kept separate
   from filing highlights and filing counts. Omit the section entirely when
   none qualify; never write a zero-count or "nothing found" sentence.
   A lane with no activity is shown by the app as one line, so do not repeat
   zero counts in prose beyond the one quiet-lane sentence.
7. `### Coverage details`, with candidate screening, selection, exclusion,
   independent-audit, nonfiling-search, and availability limitations.
8. `### Filing activity`, one exact single-line bullet per filing event.
9. `### Cited filings`, one exact bullet per unique cited filing.
10. `### Evidence ledger`, one fenced JSON object matching version 1.

The last three sections are machine appendices and hidden from the article.
`retrieval_cutoff` is independent coverage metadata and may differ from the
edition date. Never derive the edition date from `created_at` or
`retrieval_cutoff`.

## Machine grammar

Filing activity labels are exactly `new filing`, `disposition`,
`new objection letter`, and `resolved objection thread`. Preserve the
canonical filing activity and cited-filings syntax in
[the evidence contract](evidence-contract.md). A response date alone does not
prove a resolved objection thread. Humanizer QA must preserve the count lines,
frontmatter, activity and citation rows, ledger JSON, identifiers, URLs, and
all other machine grammar byte for byte.

Before review, check the actual stored edition with `get_edition`. Verify the
title and dateline, the ordered-list grouping and indentation, the per-lane
counts, the visible coverage disclosure, filing links, and hidden machine
appendices. Placeholder fixtures do not replace this edition-level check.
