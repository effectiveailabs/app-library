import { describe, expect, it } from 'vitest';
import { EvidenceValidationError, evidenceEvents, parseEvidenceLedger } from './evidenceLedger';

const ACTIVITY = `**Week counts:** 1 new filings · 0 dispositions · 0 new objection letters · 0 objection threads resolved
Overlap: 0 filings submitted and disposed in this window.

### Filing activity

- new filing: CYBR-135001001 — Program · NY — New cyber filing.

### Cited filings

- CYBR-135001001 — New cyber filing.
`;

function ledger(items: unknown[]): string {
  return `${ACTIVITY}
### Evidence ledger

\`\`\`json
${JSON.stringify({ schema_version: 1, items })}
\`\`\``;
}

const filing = {
  id: 'source-filing',
  event_id: 'event-filing',
  lane: 'liquor-bars',
  source_kind: 'filing',
  filing_tracking_number: 'CYBR-135001001',
  event_type: 'new filing',
  event_date: '2026-09-01',
  market_regime: 'admitted',
  evidence_role: 'market',
  source_label: 'Cyber filing',
  summary: 'New cyber filing.',
  provenance: { retrieved_at: '2026-09-02' },
};

const artifact = {
  id: 'source-artifact',
  event_id: 'event-filing',
  lane: 'liquor-bars',
  source_kind: 'artifact',
  artifact_id: '11111111-1111-4111-8111-111111111111',
  artifact_page: 4,
  event_type: 'new filing',
  event_date: '2026-09-01',
  market_regime: 'admitted',
  evidence_role: 'market',
  source_label: 'Program document',
  summary: 'New cyber filing.',
  provenance: { retrieved_at: '2026-09-02', page: '4' },
};

describe('parseEvidenceLedger', () => {
  it('requires canonical empty appendices and rejects zero-valued disposition breakdowns', () => {
    const empty = ledger([])
      .replace('1 new filings', '0 new filings')
      .replace('- new filing: CYBR-135001001 — Program · NY — New cyber filing.', '')
      .replace('- CYBR-135001001 — New cyber filing.', '');
    expect(parseEvidenceLedger(empty, ['liquor-bars']).items).toEqual([]);
    for (const heading of ['Filing activity', 'Cited filings']) {
      expect(() =>
        parseEvidenceLedger(empty.replace(`### ${heading}`, ''), ['liquor-bars']),
      ).toThrow(/exactly one/);
    }
    expect(() =>
      parseEvidenceLedger(empty.replace('Overlap:', 'Dispositions: 0 APPROVED.\nOverlap:'), [
        'liquor-bars',
      ]),
    ).toThrow(/Zero dispositions/);
  });
  it('deduplicates an event supported by filing and artifact sources', () => {
    const parsed = parseEvidenceLedger(ledger([filing, artifact]), ['liquor-bars']);
    expect(parsed.items).toHaveLength(2);
    expect(evidenceEvents(parsed.items)).toHaveLength(1);
  });

  it('keeps benchmarks out of market filing reconciliation', () => {
    const benchmark = {
      ...artifact,
      id: 'benchmark-source',
      event_id: 'benchmark-reference',
      event_type: 'reference',
      evidence_role: 'benchmark',
      market_regime: 'es',
    };
    const parsed = parseEvidenceLedger(ledger([filing, benchmark]), ['liquor-bars']);
    expect(parsed.items).toHaveLength(2);
    expect(evidenceEvents(parsed.items)).toHaveLength(1);
  });

  it.each([
    ['duplicate ids', [filing, { ...artifact, id: filing.id }]],
    ['duplicate source locators', [filing, { ...artifact }, { ...artifact, id: 'artifact-copy' }]],
    ['conflicting event metadata', [filing, { ...artifact, market_regime: 'es' }]],
    ['conflicting event summaries', [filing, { ...artifact, summary: 'Different.' }]],
    ['invalid artifact locator', [filing, { ...artifact, artifact_id: 'not-a-uuid' }]],
    ['undeclared lane', [{ ...filing, lane: 'security-gl' }]],
    ['artifact-only filing event', [{ ...artifact, summary: filing.summary }]],
    ['form-level product_form', [{ ...filing, product_form: 'HO3' }]],
  ])('rejects %s', (_label, items) => {
    expect(() => parseEvidenceLedger(ledger(items), ['liquor-bars'])).toThrow(
      EvidenceValidationError,
    );
  });

  it('rejects observed nonfiling events without artifact support', () => {
    const unsupported = {
      ...filing,
      event_id: 'launch',
      event_type: 'launch',
      summary: 'Observed launch.',
    };
    expect(() => parseEvidenceLedger(ledger([filing, unsupported]), ['liquor-bars'])).toThrow(
      /must contain an artifact source/,
    );
  });

  it('reconciles distinct same-filing objection events as a multiset', () => {
    const first = {
      ...filing,
      id: 'objection-1',
      event_id: 'objection-event-1',
      event_type: 'new objection letter',
      summary: 'First reviewer question.',
    };
    const second = {
      ...filing,
      id: 'objection-2',
      event_id: 'objection-event-2',
      event_type: 'new objection letter',
      summary: 'Second reviewer question.',
    };
    const md = ledger([first, second])
      .replace('1 new filings', '0 new filings')
      .replace('0 new objection letters', '2 new objection letters')
      .replace(
        '- new filing: CYBR-135001001 — Program · NY — New cyber filing.',
        '- new objection letter: CYBR-135001001 — New objection · NY — First reviewer question.\n- new objection letter: CYBR-135001001 — New objection · NY — Second reviewer question.',
      );
    expect(parseEvidenceLedger(md, ['liquor-bars']).items).toHaveLength(2);
  });

  it.each([
    ['missing categories', '**Week counts:** 1 new filings'],
    [
      'unknown category',
      '**Week counts:** 1 new filings · 0 dispositions · 0 new objection letters · 0 objection threads resolved · 1 other',
    ],
    [
      'negative count',
      '**Week counts:** -1 new filings · 0 dispositions · 0 new objection letters · 0 objection threads resolved',
    ],
  ])('rejects %s in Week counts', (_label, line) => {
    const md = ledger([filing]).replace(/^.*Week counts:.*$/m, line);
    expect(() => parseEvidenceLedger(md, ['liquor-bars'])).toThrow(EvidenceValidationError);
  });

  it('rejects a wrong overlap intersection', () => {
    const md = ledger([filing]).replace(
      'Overlap: 0 filings submitted and disposed in this window.',
      'Overlap: 1 filings submitted and disposed in this window.',
    );
    expect(() => parseEvidenceLedger(md, ['liquor-bars'])).toThrow(
      /evidence ledger intersection has 0/,
    );
  });

  it('requires a complete normalized disposition breakdown', () => {
    const disposition = {
      ...filing,
      event_type: 'disposition',
      summary: 'Filing approved.',
    };
    const md = ledger([disposition])
      .replace('1 new filings · 0 dispositions', '0 new filings · 1 dispositions')
      .replace(
        '- new filing: CYBR-135001001 — Program · NY — New cyber filing.',
        '- disposition: CYBR-135001001 — APPROVED · NY — Filing approved.',
      );
    expect(() => parseEvidenceLedger(md, ['liquor-bars'])).toThrow(
      /require exactly one Dispositions breakdown/,
    );
    const valid = md.replace('Overlap: 0 filings', 'Dispositions: 1 APPROVED.\nOverlap: 0 filings');
    expect(parseEvidenceLedger(valid, ['liquor-bars']).items).toHaveLength(1);
    expect(() =>
      parseEvidenceLedger(valid.replace('1 APPROVED.', '1 APPROVED, 0 WITHDRAWN.'), [
        'liquor-bars',
      ]),
    ).toThrow(/must be positive/);
  });
});
