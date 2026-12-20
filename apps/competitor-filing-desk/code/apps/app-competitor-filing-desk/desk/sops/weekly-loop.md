# {{title}} weekly loop

This draft-only SOP covers the previous Monday through Sunday, or an explicit
on-demand window, for {{laneCount}}: {{laneLabels}}, in {{geography}}.
Cadence: {{cadence}}.

A production run may write only one draft run record and one draft edition,
idempotently. That never permits publication, delivery, recipient,
subscription, schedule, feedback, or activation changes. Delivery is a
separate, human-approved step.

## Read first

Read each with `read_desk_doc`.

1. [Charter](../newsletter/charter.md)
2. [Tracking specification](../newsletter/tracking-spec.md)
3. [Editorial comments](../newsletter/editorial-comments.md)
4. [Roster and scope SQL](../newsletter/roster.md)
5. [Evidence contract](../newsletter/evidence-contract.md)
6. Lane specifications: {{laneSpecLinks}}
7. [Research links](../newsletter/research-links.md)
8. [Loop memory](../newsletter/loop-memory.md), recent runs (`list_runs`) and
   the prior issue, if any (`list_editions`, then `get_edition`)

## Procedure

1. Set the issue window once in the roster SQL and run every discovery
   channel with `serff_sql`. Reconcile submission, disposition,
   objection-letter, and document-verified resolution events through separate
   typed predicates. Treat `response_date` only as a review candidate, never
   as resolution.
2. Qualify candidates through rate, form, rule, underwriting, objection, and
   regulatory documents (`list_filing_files`, `read_filing_file`). Drop
   incidental keyword hits.
3. Review named competitors first in each lane; named companies are
   priorities, not filters.
4. Gather nonfiling primary evidence, including court opinions, as real
   platform artifacts. Record provenance and coverage limits.
5. Deep-read every material event. Preserve filename and page evidence, legal
   writer/program, regime, state, and distinct lifecycle dates.
6. Deduplicate source support within a stable event ID, not by tracking
   number. Reject duplicate identical activity rows, conflicts, invalid
   locators, undeclared lanes, unsupported values, and unsupported
   conclusions.
7. Select 3–7 material stories total when supported. Do not pad a quiet
   issue. Give a quiet lane one plain sentence. Leave out anything about
   {{customer}}'s own filings or activity.
8. Draft one Markdown edition with `lanes: {{lanesInline}}`. Use the reporting
   window as H1 and frontmatter `date` as the edition-date H2; a short scope
   paragraph; one ordered list of bold story headlines with four-space-
   indented continuation paragraphs; per-lane typed counts; regulatory
   friction and market research; visible coverage details; canonical filing
   appendices; and the version 1 evidence ledger.
9. Write each story in plain English: what happened, what changed, and one
   sentence starting "Why it matters for {{customer}}:". Name sources by
   carrier and filing. Every link is absolute on `{{tenantUrl}}`.
10. Reconcile the filing-event multiset across week categories, disposition
    subtypes, overlap, filing activity, cited filings, ledger event groups,
    and the per-lane `### Lane activity` counts.
11. Run the bundled
    [Effective Writing Humanizer](../skills/effective-writing-humanizer/SKILL.md)
    on reader prose only. Preserve facts, qualifications, frontmatter,
    machine appendices, identifiers, URLs, and JSON exactly. If the skill is
    unavailable, fail the run.
12. Save the draft and read the actual stored edition back with
    `get_edition`. Check the title, dateline, story list, per-lane counts,
    coverage details, filing links, and hidden appendices.
13. Stop at a reviewable draft. Idempotently create or recover only the run
    and draft edition records, then mark that run succeeded or failed, with
    corrections and open gates in its `stats`. Never publish, deliver, change
    recipients, subscriptions, or schedules, or activate anything.

## Hard evidence limits

- Filing or approval is not verified availability.
- Keyword candidates are not qualified counts.
- A response date is not proof of objection resolution.
- Background research is not all-market discovery.
- A quiet lane is not proof of a quiet market; many named competitors may
  write surplus lines.
- Sparse samples or unbootstrapped histories cannot support trend, absence,
  or acceleration claims.
