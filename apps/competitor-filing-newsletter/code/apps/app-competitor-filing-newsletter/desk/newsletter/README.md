# {{title}}

A weekly newsletter on competitor filings in {{customer}}'s specialty lines.
One Markdown-backed archive covers {{laneCount}} ({{laneIds}}), in {{geography}}.
Each issue declares every lane, including a quiet one; it is never split by
lane. The app reads the lane metadata and the hidden evidence ledger.

## Reader promise

- Plain, customer-facing English for {{audience}}. Explain filing terms the
  first time they appear.
- Select 3–7 material stories in total across the lanes when the evidence
  supports them. This is a ceiling and range, not a quota.
- Lead each lane with the competitors {{customer}} named, marked as named
  competitors; other carriers follow.
- Every story ends with one sentence starting "Why it matters for {{customer}}:".
- Separate filing events, observed nonfiling market events, source documents,
  and editorial stories. Never add them into a market total.
- Keep admitted, E&S, and unknown regimes explicit. Many named competitors
  may write surplus lines and file little publicly; say so plainly when a lane
  is quiet instead of claiming nothing happened.
- Competitors only: {{customer}}'s own filings and activity never appear.
- Every reader link is absolute on `{{tenantUrl}}` and opens the filing or
  artifact in {{customer}}'s tenant.

## Edition contract

Every edition frontmatter declares lanes as inline JSON:

```yaml
lanes: {{lanesInline}}
```

Preserve the exact `### Filing activity` and `### Cited filings` machine
appendices and add the hidden `### Evidence ledger` JSON block defined in
[the evidence contract](evidence-contract.md). Humanization must not change
frontmatter, ledger JSON, identifiers, URLs, data, or machine appendix grammar.

Reader editions use the reporting window as the H1 and frontmatter `date` as
the edition-date H2. `retrieval_cutoff` is independent coverage metadata and
may differ from the edition date. Never derive the edition date from
`created_at` or `retrieval_cutoff`. The short opening `**Scope:**` paragraph
names the lanes and the {{geography}} footprint.
`### Lead stories` contains a single ordered list of bold headlines; every
paragraph belonging to an item is indented four spaces. Nonfiling observations
belong in `### Market research`. `### Lane activity` reports the four typed
filing categories for each lane from the ledger. `### Coverage details` keeps
screening totals and source limitations.

## Surfaces

- [Charter](charter.md)
- [Editorial comments](editorial-comments.md)
- [Roster and scope SQL](roster.md)
- [Tracking specification](tracking-spec.md)
- [Evidence contract](evidence-contract.md)
{{laneLinks}}
- [Research links](research-links.md)
- [Market evidence scaffold](market-evidence/README.md)
- [Issues](issues/README.md)
- [Objection intelligence](objection-intelligence/README.md)
- [Regulatory watches](regulatory-watch/README.md)
- [Loop memory](loop-memory.md)
- [Weekly loop SOP](../sops/weekly-loop.md)
