# Roster and scope SQL

Discovery is market-wide across the lanes, in {{geography}}. Named companies
are review priorities, never a discovery whitelist.

## Executable weekly discovery

The dates below are an **EXAMPLE** Monday-through-Sunday issue window. Replace
the two date literals once per issue in `issue_window`; the end is the
exclusive next-day bound. Do not leave placeholders. Run it with `serff_sql`.

```sql
{{rosterSql}}
```

Each channel is a broad keyword screen over the lane's SERFF type-of-insurance
codes ({{toiList}}). A filing may appear in more than one channel; channel rows
are candidates, never counts.

The SERFF catalog exposes the objections table as
`public.serff_filing_objections`; the join uses its
`serff_tracking_number` column. It preserves objection-only filings without
multiplying submission or disposition candidates by out-of-window objection
history. `response_review_candidate` only queues document review:
`response_date` is never a resolution predicate.

Deep-read forms, rules, rate materials, underwriting guidance, and
correspondence with `list_filing_files` and `read_filing_file`. Drop incidental
keyword hits, such as a general exclusion in an unrelated program or a keyword
used in another sense.

## Named competitors first

Discovery is market-wide; the named competitors are review priorities, not
filters. SERFF tracking-number prefixes seen for them (a prefix is a hint for
review order only, never proof of the legal writer):

{{prefixTable}}

A competitor with no prefix observed most likely writes surplus lines and
rarely files in SERFF.

## {{customer}} excluded

The newsletter covers competitors only. Every channel drops companies whose
name contains "{{customerMatch}}", and the producer drops any {{customer}}
affiliate found in documents.

## Known limits

- Keyword results are candidate populations, not publishable filing or market
  totals.
- SERFF objections can lag correspondence in documents.
- The SQL emits candidate rows and booleans, not filing-event totals. Count
  only qualified typed event groups after evidence validation.
- A filing disposition or approval does not prove current product
  availability.
- Surplus-lines carriers file little publicly. A quiet lane is not evidence
  that the market was quiet.
