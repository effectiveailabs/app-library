import { describe, expect, it } from 'vitest';
import {
  citedFilingRows,
  extractCitations,
  filingActivity,
  filingLedger,
  filingLedgerActivityChips,
  filingLedgerFilterLabel,
  filingLedgerStatusChips,
  filingLedgerSubfilters,
  filterFilingLedger,
  referenceFilings,
} from './citations';

const SAMPLE = `## Issue #1 · Week of Jun 29 - Jul 5, 2026

### Lead stories

1. **Northgate CA +6.9%** rides PENDING from pre-window (NGTE-134953695).
2. **Ridgeview WI $753.8M 0% refile RESOLVED** — individual band -17.44%/+21.62% on 844,815 PIF (RDGB-135005392 · \`serff_rate_impact.min_change\`).

### Big-state pulse

**TX:** Northgate's 4-filing form refresh, all PENDING (NGTE-135001097/1876/1976/1970 · Change Sheet).
**NC:** RAD8 trio (BLST-135002556/135006012/135005810) — dispositions pending.

### Watchlist

- **Northgate MD Feb +5.1% (NGTE-134853355) — STILL PENDING.** Chain closes when MD disposes.
- **Ridgeview MGA nonstandard UT** +2.7% on $8.7M micro-book (RDGA-134970659).
- Ashford MD tier placement (ASHF-135002189) expedited; NGTE-134953695 also mentioned again.
`;

describe('extractCitations', () => {
  const groups = extractCitations(SAMPLE);
  const all = groups.flatMap((g) => g.filings.map((f) => f.trackingNumber));

  it('expands slash shorthand into full tracking numbers', () => {
    expect(all).toContain('NGTE-135001097');
    expect(all).toContain('NGTE-135001876');
    expect(all).toContain('NGTE-135001976');
    expect(all).toContain('NGTE-135001970');
    // full numbers after slashes
    expect(all).toContain('BLST-135002556');
    expect(all).toContain('BLST-135006012');
    expect(all).toContain('BLST-135005810');
  });

  it('groups by carrier with prefix mapping', () => {
    const northgate = groups.find((g) => g.carrier === 'Northgate');
    expect(northgate).toBeDefined();
    expect(northgate?.filings.length).toBe(6);
    const keel = groups.find((g) => g.note === 'includes Keel programs');
    expect(keel?.carrier).toBe('Bluestone');
    const ridgeview = groups.find((g) => g.carrier === 'Ridgeview' && !g.note);
    expect(ridgeview?.filings.map((f) => f.trackingNumber)).toEqual(
      expect.arrayContaining(['RDGB-135005392', 'RDGA-134970659']),
    );
    expect(groups.find((g) => g.carrier === 'Ashford Mutual')).toBeDefined();
  });

  it('dedupes repeat mentions and tracks sections', () => {
    const northgate = groups.find((g) => g.carrier === 'Northgate');
    const ca = northgate?.filings.find((f) => f.trackingNumber === 'NGTE-134953695');
    expect(ca?.mentions).toBe(2);
    expect(ca?.sections).toEqual(['Lead stories', 'Open questions']);
  });

  it('does not invent summaries when the producer omitted a cited row', () => {
    const sf = groups.find((g) => g.carrier === 'Ridgeview' && !g.note);
    const wi = sf?.filings.find((f) => f.trackingNumber === 'RDGB-135005392');
    expect(wi?.summary).toBe('');
  });
});

describe('cited-filings appendix (producer-written summaries)', () => {
  const WITH_APPENDIX = `${SAMPLE}
### Cited filings

- NGTE-134953695 — Northgate's California +6.9% (vs 16.5% indicated, $5.25B book), riding pending from before the window.
- RDGB-135005392 — [Ridgeview](https://example.com)'s **Wisconsin** $753.8M 0% refile, a revenue-neutral vehicle-symbol reshuffle.
- ZZZZ-999999999 — Appendix-only entry that is never cited in the body.
`;
  const groups = extractCitations(WITH_APPENDIX);
  const all = groups.flatMap((g) => g.filings);
  const byTn = (tn: string) => all.find((f) => f.trackingNumber === tn);

  it('appendix summary overrides the nearest-context heuristic', () => {
    expect(byTn('NGTE-134953695')?.summary).toBe(
      "Northgate's California +6.9% (vs 16.5% indicated, $5.25B book), riding pending from before the window.",
    );
  });

  it('strips markdown from appendix summaries', () => {
    const wi = byTn('RDGB-135005392');
    expect(wi?.summary).toContain("Ridgeview's Wisconsin $753.8M 0% refile");
    expect(wi?.summary).not.toContain('**');
    expect(wi?.summary).not.toContain('](');
  });

  it('appendix lines never count as mentions or sections', () => {
    const ca = byTn('NGTE-134953695');
    expect(ca?.mentions).toBe(2); // unchanged from body-only extraction
    expect(ca?.sections).toEqual(['Lead stories', 'Open questions']);
  });

  it('filings only present in the appendix are not listed', () => {
    expect(byTn('ZZZZ-999999999')).toBeUndefined();
  });

  it('does not use heuristic prose as authoritative cited evidence', () => {
    expect(byTn('RDGA-134970659')?.summary).toBe('');
  });
});

describe('(reference) marker', () => {
  const WITH_REFERENCE = `### Lead stories

1. **Story** referencing credit model BLST-134456442 alongside BLST-135002556.

### Cited filings

- BLST-134456442 (reference) — Credit model cited as supporting material only.
- BLST-135002556 — A real tracked filing.
`;
  const groups = extractCitations(WITH_REFERENCE);
  const all = groups.flatMap((g) => g.filings);
  const byTn = (tn: string) => all.find((f) => f.trackingNumber === tn);

  it('flags reference-only filings and keeps their summary', () => {
    const ref = byTn('BLST-134456442');
    expect(ref?.reference).toBe(true);
    expect(ref?.summary).toBe('Credit model cited as supporting material only.');
  });

  it('does not flag tracked filings', () => {
    expect(byTn('BLST-135002556')?.reference).toBeUndefined();
  });

  it('referenceFilings() exposes the set for the article linkifier', () => {
    expect(referenceFilings(WITH_REFERENCE)).toEqual(new Set(['BLST-134456442']));
  });
});

describe('filing activity appendix', () => {
  const WITH_ACTIVITY = `### Lead stories

1. **Story** cites NGTE-135001097.
2. **Reference story** cites BLST-134456442.

### Filing activity

- new filing: NGTE-135001097 — Northgate · TX — Policy form refresh.
- new filing: KEEL-135003252 — Bluestone/Keel · PA — Flat 0.0% cleanup.
- new filing: BLST-135005911 — Keel Mutual · NJ — Form filing.
- new filing: BLST-135003076 — Keel Specialty · KY — Rule filing.
- disposition: ASHF-134985185 — Approved · GA — Disposed 7/1.
- disposition: RDGC-134904031 — Withdrawn · AR — Pulled to refile.
- new objection letter: RDGB-134990154 — New objection · NC — Reviewer asked for declaration-form change.
- resolved objection thread: NGTE-134893564 — Resolved · MD — Response 7/1; filing closed 7/2.

### Cited filings

- NGTE-135001097 — Authored cited summary for the form refresh.
- BLST-134456442 (reference) — Credit model cited as supporting material only.
`;

  it('parses activity rows for stat-card filters', () => {
    expect(filingActivity(WITH_ACTIVITY)).toEqual([
      {
        kind: 'new-filings',
        trackingNumber: 'NGTE-135001097',
        tag: 'Northgate · TX',
        summary: 'Policy form refresh.',
      },
      {
        kind: 'new-filings',
        trackingNumber: 'KEEL-135003252',
        tag: 'Bluestone/Keel · PA',
        summary: 'Flat 0.0% cleanup.',
      },
      {
        kind: 'new-filings',
        trackingNumber: 'BLST-135005911',
        tag: 'Keel Mutual · NJ',
        summary: 'Form filing.',
      },
      {
        kind: 'new-filings',
        trackingNumber: 'BLST-135003076',
        tag: 'Keel Specialty · KY',
        summary: 'Rule filing.',
      },
      {
        kind: 'dispositions',
        trackingNumber: 'ASHF-134985185',
        tag: 'Approved · GA',
        summary: 'Disposed 7/1.',
      },
      {
        kind: 'dispositions',
        trackingNumber: 'RDGC-134904031',
        tag: 'Withdrawn · AR',
        summary: 'Pulled to refile.',
      },
      {
        kind: 'new-objections',
        trackingNumber: 'RDGB-134990154',
        tag: 'New objection · NC',
        summary: 'Reviewer asked for declaration-form change.',
      },
      {
        kind: 'resolved-objections',
        trackingNumber: 'NGTE-134893564',
        tag: 'Resolved · MD',
        summary: 'Response 7/1; filing closed 7/2.',
      },
    ]);
  });

  it('merges activity rows and cited filings into one ledger', () => {
    const ledger = filingLedger(WITH_ACTIVITY);
    const byTn = (tn: string) => ledger.find((entry) => entry.trackingNumber === tn);

    expect(ledger.map((entry) => entry.trackingNumber)).toEqual([
      'NGTE-135001097',
      'KEEL-135003252',
      'BLST-135005911',
      'BLST-135003076',
      'ASHF-134985185',
      'RDGC-134904031',
      'RDGB-134990154',
      'NGTE-134893564',
      'BLST-134456442',
    ]);

    expect(byTn('NGTE-135001097')).toMatchObject({
      cited: true,
      activityKinds: ['new-filings'],
      activityTags: ['Northgate · TX'],
      summary: 'Authored cited summary for the form refresh.',
    });
    const northgate = byTn('NGTE-135001097');
    expect(northgate).toBeDefined();
    if (northgate) expect(filingLedgerActivityChips(northgate)).toEqual(['New filing']);
    expect(byTn('ASHF-134985185')).toMatchObject({
      cited: false,
      summary: 'Disposed 7/1.',
    });
    expect(byTn('BLST-134456442')).toMatchObject({
      cited: true,
      reference: true,
    });
  });

  it('filters the unified ledger by cited, activity, and objections', () => {
    const ledger = filingLedger(WITH_ACTIVITY);
    const ids = (filter: Parameters<typeof filterFilingLedger>[1]) =>
      filterFilingLedger(ledger, filter).map((entry) => entry.trackingNumber);

    expect(ids('all')).toHaveLength(9);
    expect(ids('cited')).toEqual(['NGTE-135001097', 'BLST-134456442']);
    expect(ids('new-filings')).toEqual([
      'NGTE-135001097',
      'KEEL-135003252',
      'BLST-135005911',
      'BLST-135003076',
    ]);
    expect(ids('new-source:northgate')).toEqual(['NGTE-135001097']);
    expect(ids('new-source:bluestone-keel')).toEqual([
      'KEEL-135003252',
      'BLST-135005911',
      'BLST-135003076',
    ]);
    expect(ids('dispositions')).toEqual(['ASHF-134985185', 'RDGC-134904031']);
    expect(ids('disposition-outcome:approved')).toEqual(['ASHF-134985185']);
    expect(ids('disposition-outcome:withdrawn')).toEqual(['RDGC-134904031']);
    expect(ids('objections')).toEqual(['RDGB-134990154', 'NGTE-134893564']);
    expect(ids('new-objections')).toEqual(['RDGB-134990154']);
    expect(ids('resolved-objections')).toEqual(['NGTE-134893564']);
  });

  it('builds nested filter options for new filings, dispositions, and objections', () => {
    const ledger = filingLedger(WITH_ACTIVITY);

    expect(filingLedgerSubfilters(ledger, 'new-filings')).toEqual([
      { filter: 'new-filings', label: 'All new filings' },
      { filter: 'new-source:bluestone-keel', label: 'Bluestone/Keel' },
      { filter: 'new-source:northgate', label: 'Northgate' },
    ]);
    expect(filingLedgerSubfilters(ledger, 'dispositions')).toEqual([
      { filter: 'dispositions', label: 'All dispositions' },
      { filter: 'disposition-outcome:approved', label: 'Approved' },
      { filter: 'disposition-outcome:withdrawn', label: 'Withdrawn' },
    ]);
    expect(filingLedgerSubfilters(ledger, 'objections')).toEqual([
      { filter: 'objections', label: 'All objection filings' },
      { filter: 'new-objections', label: 'New objection filings' },
      { filter: 'resolved-objections', label: 'Resolved objection filings' },
    ]);
  });

  it('shows pending status rows inside the disposition filters', () => {
    const withPending = WITH_ACTIVITY.replace(
      '\n### Cited filings',
      '\n- disposition: NGTE-134853355 — Pending status · MD — Status update only; formal disposition still pending.\n\n### Cited filings',
    );
    const ledger = filingLedger(withPending);

    expect(filingLedgerFilterLabel(ledger, 'dispositions')).toBe('Status/dispositions');
    expect(filingLedgerSubfilters(ledger, 'dispositions')).toEqual([
      { filter: 'dispositions', label: 'All status/dispositions' },
      { filter: 'disposition-outcome:approved', label: 'Approved' },
      { filter: 'disposition-outcome:withdrawn', label: 'Withdrawn' },
      { filter: 'disposition-outcome:pending-status', label: 'Pending status' },
    ]);
    expect(filterFilingLedger(ledger, 'disposition-outcome:pending-status')).toHaveLength(1);
  });

  it('keeps inferred status chips distinct from activity chips', () => {
    const ledger = filingLedger(WITH_ACTIVITY);
    const byTn = (tn: string) => ledger.find((entry) => entry.trackingNumber === tn);
    const newObjection = byTn('RDGB-134990154');
    const resolvedObjection = byTn('NGTE-134893564');

    expect(newObjection).toBeDefined();
    expect(resolvedObjection).toBeDefined();
    if (newObjection) expect(filingLedgerStatusChips(newObjection)).toEqual([]);
    if (resolvedObjection) expect(filingLedgerStatusChips(resolvedObjection)).toEqual([]);
    const flatFiling = byTn('KEEL-135003252');
    expect(flatFiling).toBeDefined();
    if (flatFiling) expect(filingLedgerStatusChips(flatFiling)).not.toContain('0%/flat');
  });
});

describe('strict machine appendix grammar', () => {
  it('preserves cited row order and rejects misplaced reference markers', () => {
    const parsed = citedFilingRows(`### Cited filings

- NGTE-135001097 — First.
- BLST-134456442 (reference) — Second.
- KEEL-135003252 — (reference) — misplaced marker.
`);
    expect(parsed.rows.map((row) => row.trackingNumber)).toEqual([
      'NGTE-135001097',
      'BLST-134456442',
    ]);
    expect(parsed.issues).toEqual([
      'Malformed cited filings row: - KEEL-135003252 — (reference) — misplaced marker.',
    ]);
  });
});
