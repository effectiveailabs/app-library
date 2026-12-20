import { describe, expect, it } from 'vitest';
import { stripDataSourceCites } from './dataSources';
import { readerProse } from './readerProse';

// Every fixture below is a verbatim fragment from a production edition
// (Issue #0 or the Issue #1 draft).

describe('stripDataSourceCites', () => {
  it('removes cite-only paren groups', () => {
    expect(
      stripDataSourceCites(
        'Aggregate -1.78% on $501.0M (`serff_rate_impact.overall_rate_impact`);',
      ),
    ).toBe('Aggregate -1.78% on $501.0M;');
    expect(stripDataSourceCites('across all four rosters (`serff.filing_info_normalized`).')).toBe(
      'across all four rosters.',
    );
    expect(stripDataSourceCites('PCF 9820C (`serff_form_info.form_action`);')).toBe('PCF 9820C;');
  });

  it('removes "· `id`" cite appendages inside parens', () => {
    expect(
      stripDataSourceCites('(RDGM-135005392 · `serff_rate_impact.min_change/max_change`).'),
    ).toBe('(RDGM-135005392).');
    expect(stripDataSourceCites('(NGTX-134930807 · `serff_rate_impact`)')).toBe('(NGTX-134930807)');
    expect(stripDataSourceCites('(ASHF-134857903 · `objections_text`).')).toBe('(ASHF-134857903).');
    expect(stripDataSourceCites('(ASHF-135004413 · `serff_form_info`, 1 revised form);')).toBe(
      '(ASHF-135004413, 1 revised form);',
    );
  });

  it('removes dash/semicolon/comma cite appendages', () => {
    expect(
      stripDataSourceCites(
        '($151.7M / $193.1M, min=max=0, 0 policyholders — `serff_rate_impact`).',
      ),
    ).toBe('($151.7M / $193.1M, min=max=0, 0 policyholders).');
    expect(stripDataSourceCites('($399M; `serff_rate_impact.company_info_json`).')).toBe(
      '($399M).',
    );
    expect(
      stripDataSourceCites('(lineage: 37 form rows, NEW + replacements, `serff_form_info`).'),
    ).toBe('(lineage: 37 form rows, NEW + replacements).');
  });

  it('humanizes grammar-woven identifiers instead of breaking the sentence', () => {
    expect(stripDataSourceCites('`serff_filing_objections` counts are floors')).toBe(
      'SERFF objection data counts are floors',
    );
    expect(stripDataSourceCites('memos via `florida_filings` on request.')).toBe(
      'memos via Florida filings data on request.',
    );
    expect(stripDataSourceCites('no `serff_form_info` rows — rating rule, not form')).toBe(
      'no SERFF form data rows — rating rule, not form',
    );
  });

  it('strips bare (unticked) identifiers in cite positions', () => {
    expect(stripDataSourceCites('(RDGM-135005392 · serff_rate_impact)')).toBe('(RDGM-135005392)');
    expect(stripDataSourceCites('at 0% (serff_rate_impact).')).toBe('at 0%.');
  });
});

describe('readerProse — document names', () => {
  it('drops extensions and humanizes underscored filenames', () => {
    expect(readerProse('indicated (NM_Filing_Packet_8-1-2026.txt p.1; Exh 1 p.4, Exh 10).')).toBe(
      'indicated (NM Filing Packet 8-1-2026 p.1; Exh 1 p.4, Exh 10).',
    );
    expect(readerProse('(VA_Filing_Memo.txt p.1-2)')).toBe('(VA Filing Memo p.1-2)');
    expect(readerProse('(Filing_Memo_NGIC_.pdf p.1)')).toBe('(Filing Memo NGIC p.1)');
    expect(readerProse('(3MDPPAANAICR60386FilingMemo.pdf, Att. I p.1 [PDF p.5])')).toBe(
      '(3MDPPAANAICR60386FilingMemo, Att. I p.1 [PDF p.5])',
    );
  });

  it('collapses tracking-number filenames so the filing linkifier catches them', () => {
    // "ASHF-134985185.txt p.6-13" previously rendered as a filing chip
    // followed by a dangling ".txt p.6-13".
    expect(readerProse('(ASHF-134985185.txt p.6-13; ASHF-134985182.txt p.2/7/9/13)')).toBe(
      '(ASHF-134985185 p.6-13; ASHF-134985182 p.2/7/9/13)',
    );
    expect(
      readerProse(
        '(correct: Ridgeview Mutual -13.3%/+11.3% — RDGM-134996673.txt p.6, filer entry error)',
      ),
    ).toBe('(correct: Ridgeview Mutual -13.3%/+11.3% — RDGM-134996673 p.6, filer entry error)');
  });

  it('humanizes underscored doc names without extensions', () => {
    expect(readerProse('context in Hawaii_General_Requirements_v13 p.13')).toBe(
      'context in Hawaii General Requirements v13 p.13',
    );
  });
});

describe('readerProse — open-questions language', () => {
  it('maps legacy watchlist phrasing onto the Open-questions frame', () => {
    // Ledger phrases ("Dropped from watchlist" → "Question closed") are
    // producer bookkeeping — since 2026-07-07 they are stripped from
    // reader prose entirely, not rephrased.
    expect(
      readerProse(
        '844,815 PIF (RDGM-135005392 · `serff_rate_impact.min_change/max_change`). Dropped from watchlist.',
      ),
    ).toBe('844,815 PIF (RDGM-135005392).');
    expect(readerProse('RESOLVED (from Issue #0 watchlist).')).toBe(
      'RESOLVED (an Issue #0 open question).',
    );
    expect(readerProse('watch continues (issue 2 of 3 on the watchlist clock).')).toBe(
      'watch continues (issue 2 of 3 on the open-questions clock).',
    );
    expect(readerProse('the age>64 UW question — see watchlist.')).toBe(
      'the age>64 UW question — see Open questions.',
    );
    expect(readerProse('### Watchlist')).toBe('### Open questions');
  });
});

describe('readerProse — invariants', () => {
  it('never leaves machine identifiers or raw file extensions behind', () => {
    const body = [
      'Aggregate -1.78% (`serff_rate_impact.overall_rate_impact`); VA (VA_Filing_Memo.txt p.1-2).',
      '(ASHF-134985185.txt p.6-13) and (PLMA-135001764 · `serff_rate_impact`).',
      '`serff_filing_objections` counts are floors; memos via `florida_filings` on request.',
    ].join('\n');
    const out = readerProse(body);
    expect(out).not.toMatch(/`/);
    expect(out).not.toMatch(/\.(txt|pdf)\b/);
    expect(out).not.toMatch(/serff[_.]/);
    expect(out).not.toMatch(/florida_/);
  });

  it('preserves tracking numbers, deltas, and dollar sizes verbatim', () => {
    const s = 'Ridgeview Mutual -1.1% ($1.45B) / RDGF +3.2% ($94.7M) (RDGM-134997212, PENDING).';
    expect(readerProse(s)).toBe(s);
  });
});
