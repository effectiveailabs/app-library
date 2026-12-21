import { describe, expect, it } from 'vitest';
import { excerpt, filingCountsByLane, parseEdition } from './edition';
import type { Edition, EvidenceEventType, EvidenceItem, Lane } from './types';

function edition(content_md: string): Edition {
  return {
    id: 1,
    issue_number: 1,
    title: 'Issue #1',
    status: 'published',
    content_md: `---
lanes: ["liquor-bars", "security-gl"]
---
${content_md}

### Filing activity

- new filing: CYBR-135001001 — Admitted · NY — New cyber program.
- disposition: HOME-135001002 — Approved · TX — HO3 form approved.
- new objection letter: HOME-135001003 — New objection · TX — Reviewer question.
- resolved objection thread: CYBR-135001004 — Resolved · PA — Thread closed.

### Cited filings

- CYBR-135001001 — New cyber program.
- HOME-135001002 — HO3 form approved.
- HOME-135001003 — Reviewer question.
- CYBR-135001004 — Thread closed.

### Evidence ledger

\`\`\`json
{"schema_version":1,"items":[
  {"id":"filing-1","event_id":"event-1","lane":"liquor-bars","source_kind":"filing","filing_tracking_number":"CYBR-135001001","event_type":"new filing","event_date":"2026-07-01","market_regime":"admitted","evidence_role":"market","source_label":"Cyber filing","summary":"New cyber program.","provenance":{"retrieved_at":"2026-07-06"}},
  {"id":"filing-2","event_id":"event-2","lane":"security-gl","source_kind":"filing","filing_tracking_number":"HOME-135001002","event_type":"disposition","event_date":"2026-07-02","market_regime":"admitted","evidence_role":"market","source_label":"Home filing","summary":"HO3 form approved.","provenance":{"retrieved_at":"2026-07-06"}},
  {"id":"filing-3","event_id":"event-3","lane":"security-gl","source_kind":"filing","filing_tracking_number":"HOME-135001003","event_type":"new objection letter","event_date":"2026-07-03","market_regime":"unknown","evidence_role":"market","source_label":"Home objection","summary":"Reviewer question.","provenance":{"retrieved_at":"2026-07-06"}},
  {"id":"filing-4","event_id":"event-4","lane":"liquor-bars","source_kind":"filing","filing_tracking_number":"CYBR-135001004","event_type":"resolved objection thread","event_date":"2026-07-04","market_regime":"unknown","evidence_role":"market","source_label":"Cyber response","summary":"Thread closed.","provenance":{"retrieved_at":"2026-07-06"}}
]}
\`\`\``,
    html_artifact_id: null,
    cb_path: null,
    sent_at: null,
    created_at: '2026-07-06T00:00:00Z',
  };
}

describe('parseEdition', () => {
  it('keeps the disposition breakdown with the stat cards, not in the article body', () => {
    const parsed = parseEdition(
      edition(`# Harborline Specialty Filing Newsletter
## Issue #1 · Week of Jun 29 - Jul 5, 2026

**Week counts:** 1 new filings · 1 dispositions · 1 new objection letters · 1 objection threads resolved
Dispositions: 1 APPROVED.
Overlap: 0 filings submitted and disposed in this window.

### Lead stories

1. **Lead** — body.
`),
    );

    expect(parsed.weekCounts).toEqual([
      '1 new filings',
      '1 dispositions',
      '1 new objection letters',
      '1 objection threads resolved',
    ]);
    expect(parsed.weekCountsNote).toBe('Dispositions: 1 APPROVED.');
    expect(parsed.bodyMd).not.toContain('Dispositions: 1 APPROVED');
    expect(parsed.lanes).toEqual(['liquor-bars', 'security-gl']);
    expect(parsed.evidenceLedger.items).toHaveLength(4);
    expect(parsed.bodyMd).not.toContain('### Evidence ledger');
  });

  it('uses corrected-edition frontmatter for the reporting window and edition date', () => {
    const corrected = edition(`# September 7–13, 2026
## September 14, 2026

**Week counts:** 1 new filings · 1 dispositions · 1 new objection letters · 1 objection threads resolved
Dispositions: 1 APPROVED.
Overlap: 0 filings submitted and disposed in this window.

### Lead stories

1. **A corrected numbered lead.**
    Its continuation paragraph stays attached to the lead.
`);
    corrected.content_md = corrected.content_md.replace(
      'lanes: ["liquor-bars", "security-gl"]',
      'lanes: ["liquor-bars", "security-gl"]\nwindow_start: 2026-09-07\nwindow_end: 2026-09-13\ndate: 2026-09-14',
    );
    const parsed = parseEdition(corrected);
    expect(parsed.windowLabel).toBe('September 7–13, 2026');
    expect(parsed.editionDateLabel).toBe('September 14, 2026');
    expect(parsed.bodyMd).toContain('Its continuation paragraph stays attached');
  });

  it('does not infer an edition date from retrieval cutoff or row creation time', () => {
    const missingDate = edition(`# Reporting window
## Issue #1
**Week counts:** 1 new filings · 1 dispositions · 1 new objection letters · 1 objection threads resolved
Dispositions: 1 APPROVED.
Overlap: 0 filings submitted and disposed in this window.
`);
    missingDate.content_md = missingDate.content_md.replace(
      'lanes: ["liquor-bars", "security-gl"]',
      'lanes: ["liquor-bars", "security-gl"]\nretrieval_cutoff: 2026-09-15',
    );
    expect(parseEdition(missingDate).editionDateLabel).toBe('Edition date not provided');
  });
});

describe('filingCountsByLane', () => {
  const make = (
    eventId: string,
    lane: Lane,
    eventType: EvidenceEventType,
    overrides: Partial<EvidenceItem> = {},
  ): EvidenceItem => ({
    id: `${eventId}-${overrides.source_kind ?? 'filing'}`,
    event_id: eventId,
    lane,
    source_kind: 'filing',
    filing_tracking_number: 'TEST-123456789',
    event_type: eventType,
    event_date: '2026-09-10',
    market_regime: 'admitted',
    evidence_role: 'market',
    source_label: eventId,
    summary: eventId,
    provenance: { retrieved_at: '2026-09-14' },
    ...overrides,
  });

  it('deduplicates event sources and excludes benchmarks, references, and nonfiling events', () => {
    const items: EvidenceItem[] = [];
    for (let i = 0; i < 13; i++) items.push(make(`cyber-new-${i}`, 'liquor-bars', 'new filing'));
    for (let i = 0; i < 27; i++)
      items.push(make(`cyber-disposition-${i}`, 'liquor-bars', 'disposition'));
    for (let i = 0; i < 6; i++)
      items.push(make(`cyber-objection-${i}`, 'liquor-bars', 'new objection letter'));
    for (let i = 0; i < 3; i++) items.push(make(`home-new-${i}`, 'security-gl', 'new filing'));
    items.push(
      make('cyber-new-0', 'liquor-bars', 'new filing', {
        id: 'supporting-artifact',
        source_kind: 'artifact',
        filing_tracking_number: undefined,
        artifact_id: '11111111-1111-4111-8111-111111111111',
      }),
      make('benchmark', 'liquor-bars', 'new filing', { evidence_role: 'benchmark' }),
      make('reference', 'liquor-bars', 'reference'),
      make('release-one', 'liquor-bars', 'launch', {
        source_kind: 'artifact',
        filing_tracking_number: undefined,
        artifact_id: '22222222-2222-4222-8222-222222222222',
      }),
      make('release-two', 'security-gl', 'market update', {
        source_kind: 'artifact',
        filing_tracking_number: undefined,
        artifact_id: '33333333-3333-4333-8333-333333333333',
      }),
    );

    expect(filingCountsByLane(items, ['liquor-bars', 'security-gl'])).toEqual([
      {
        lane: 'liquor-bars',
        counts: {
          'new filing': 13,
          disposition: 27,
          'new objection letter': 6,
          'resolved objection thread': 0,
        },
      },
      {
        lane: 'security-gl',
        counts: {
          'new filing': 3,
          disposition: 0,
          'new objection letter': 0,
          'resolved objection thread': 0,
        },
      },
    ]);
  });
});

describe('excerpt', () => {
  it('never exposes machine blocks when there is no lead story', () => {
    const parsed = edition(`# Harborline Specialty Filing Newsletter
## Issue #1

**Week counts:** 1 new filings · 1 dispositions · 1 new objection letters · 1 objection threads resolved
Dispositions: 1 APPROVED.
Overlap: 0 filings submitted and disposed in this window.
`);
    expect(excerpt(parsed)).not.toMatch(/Evidence ledger|schema_version|filing-1/);
  });
});
