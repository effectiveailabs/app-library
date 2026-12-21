// Machine data-source identifiers (SQL table.column, internal dataset names)
// must never surface in reader prose (editorial rule, 2026-07-06). The
// producer writes human phrasing going forward; this is the render-side
// safety net that humanizes any identifier that still slips through —
// original text is preserved in tooltips for auditability.

/** Anchored test: is this entire token a machine data-source identifier?
 * Tolerates compound column lists like `serff_rate_impact.min_change/max_change`. */
export const DATA_SOURCE_EXACT_RE =
  /^(?:serff|florida)[a-z0-9_]*(?:\.[a-z0-9_]+(?:\/[a-z0-9_]+)*)*$/;

/** Global matcher for identifiers embedded in plain text (captions etc.). */
export const DATA_SOURCE_GLOBAL_RE =
  /\b(?:serff|florida)[a-z0-9_]*\.[a-z0-9_.]+\b|\b(?:serff|florida)_[a-z0-9_]+\b/g;

const LABELS: Array<[RegExp, string]> = [
  [/^serff_rate_impact/, 'SERFF rate-impact data'],
  [/^serff_form_info/, 'SERFF form data'],
  [/^serff[._]filing_info/, 'SERFF filing data'],
  [/^serff_filing_objections/, 'SERFF objection data'],
  [/^florida/, 'Florida filings data'],
];

export function dataSourceLabel(id: string): string {
  return LABELS.find(([re]) => re.test(id))?.[1] ?? 'SERFF data';
}

/** Replace machine identifiers in plain text with human labels. */
export function humanizeDataSources(text: string): string {
  return text.replace(DATA_SOURCE_GLOBAL_RE, (m) => dataSourceLabel(m));
}

// ── Cite stripping (2026-07-06, rev. 2) ──────────────────────────────
// Data-source cites are internal verification plumbing and never appear
// in reader prose — not even in human terms. Cite *fragments* (`id`
// appendages after ·/—/;/, and parenthesised cite-only groups) are
// removed entirely; identifiers woven into sentence grammar (e.g.
// "`serff_filing_objections` counts are floors") fall back to the human
// label as plain text, because deleting them would break the sentence.

/** A backticked lowercase machine identifier (SQL table/column, dataset, CLI). */
const TICKED = String.raw`\x60[a-z][a-z0-9_./]*\x60`;

const CITE_PAREN_RE = new RegExp(String.raw`\s*\(\s*${TICKED}(?:\s*[/,;·]\s*${TICKED})*\s*\)`, 'g');
const CITE_SEP_RE = new RegExp(String.raw`\s*[·;,]\s*${TICKED}`, 'g');
const CITE_DASH_RE = new RegExp(String.raw`\s*[—–]\s*${TICKED}(?=\s*[),;.])`, 'g');
const TICKED_DATA_SOURCE_RE = /`((?:serff|florida)[a-z0-9_./]*)`/g;

// Same cite-fragment positions, but with a *bare* (unticked) identifier —
// the DB copy of an edition may carry identifiers without code ticks.
const BARE = String.raw`(?:serff|florida)[a-z0-9_]*(?:\.[a-z0-9_]+(?:/[a-z0-9_]+)*)*`;
const BARE_CITE_PAREN_RE = new RegExp(
  String.raw`\s*\(\s*${BARE}(?:\s*[/,;·]\s*${BARE})*\s*\)`,
  'g',
);
const BARE_CITE_SEP_RE = new RegExp(String.raw`\s*[·;]\s*${BARE}(?=\s*[),;.]|\s*$)`, 'gm');

/** Remove data-source cite fragments from markdown prose entirely. */
export function stripDataSourceCites(md: string): string {
  return (
    md
      .replace(CITE_PAREN_RE, '')
      .replace(CITE_SEP_RE, '')
      .replace(CITE_DASH_RE, '')
      .replace(TICKED_DATA_SOURCE_RE, (_, id) => dataSourceLabel(id))
      .replace(BARE_CITE_PAREN_RE, '')
      .replace(BARE_CITE_SEP_RE, '')
      .replace(DATA_SOURCE_GLOBAL_RE, (m) => dataSourceLabel(m))
      .replace(/\(\s*\)/g, '')
      // Collapse double spaces left mid-sentence by cite removal — but only
      // after a non-space char. Leading indentation must survive: 4-space
      // continuation paragraphs keep multi-paragraph lead stories inside ONE
      // ordered list (otherwise every story renders as "1.").
      .replace(/(\S)[ \t]{2,}/g, '$1 ')
  );
}
