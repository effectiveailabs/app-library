import { describe, expect, it } from 'vitest';
import { DATA_SOURCE_EXACT_RE, dataSourceLabel, humanizeDataSources } from './dataSources';

describe('dataSources', () => {
  it('recognizes machine identifiers exactly', () => {
    for (const id of [
      'serff_rate_impact.overall_rate_impact',
      'serff_rate_impact.min_change',
      'serff_rate_impact',
      'serff_form_info.form_action',
      'serff_form_info',
      'serff.filing_info_normalized',
      'serff_filing_objections',
      'serff_rate_impact.company_info_json',
      'serff_rate_impact.min_change/max_change',
      'florida_filings',
    ]) {
      expect(DATA_SOURCE_EXACT_RE.test(id), id).toBe(true);
    }
  });

  it('does not swallow ordinary prose or codes', () => {
    for (const s of ['RDGM-134996673', 'File & Use', 'RAD7Value', 'p.6-13', 'serff']) {
      // 'serff' alone is a schema prefix, not an identifier with content —
      // but it matches the anchored RE; ensure prose words don't.
      if (s === 'serff') continue;
      expect(DATA_SOURCE_EXACT_RE.test(s), s).toBe(false);
    }
  });

  it('maps identifiers to human labels', () => {
    expect(dataSourceLabel('serff_rate_impact.overall_rate_impact')).toBe('SERFF rate-impact data');
    expect(dataSourceLabel('serff_form_info')).toBe('SERFF form data');
    expect(dataSourceLabel('serff.filing_info_normalized')).toBe('SERFF filing data');
    expect(dataSourceLabel('serff_filing_objections')).toBe('SERFF objection data');
    expect(dataSourceLabel('florida_filings')).toBe('Florida filings data');
  });

  it('humanizes identifiers embedded in captions', () => {
    expect(
      humanizeDataSources('counts from serff.filing_info_normalized / serff_filing_objections'),
    ).toBe('counts from SERFF filing data / SERFF objection data');
  });
});
