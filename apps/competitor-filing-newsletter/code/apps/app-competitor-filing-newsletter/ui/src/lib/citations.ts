/**
 * Extract every filing citation from an edition's markdown and group by
 * carrier. Unknown prefixes group under "Other filings".
 *
 * Summaries: the producer writes a per-filing "### Cited filings" appendix
 * (`- TRACKING — one-to-two sentence summary`) which is authoritative for
 * the citations tab. The nearest-context heuristic below only fills gaps —
 * legacy editions or filings the appendix missed.
 */
import { DESK } from './desk.generated';
import { readerProse } from './readerProse';
import { stripMachineSections } from './sections';
import type { EvidenceItem, EvidenceRole, Lane, MarketRegime } from './types';

export interface CitedFiling {
  trackingNumber: string;
  sections: string[];
  summary: string;
  mentions: number;
  /** Cited as supporting material only (e.g., a referenced credit model) —
   * not in the tracked filing set, so linking would 404. Marked by the
   * producer with `(reference)` in the cited-filings appendix. */
  reference?: boolean;
}

export interface CarrierGroup {
  carrier: string;
  note?: string;
  filings: CitedFiling[];
  mentions: number;
}

export type FilingActivityKind =
  'new-filings' | 'dispositions' | 'new-objections' | 'resolved-objections';

export type FilingLedgerBaseFilter =
  | 'all'
  | 'cited'
  | 'new-filings'
  | 'dispositions'
  | 'objections'
  | 'new-objections'
  | 'resolved-objections';
export type FilingLedgerFilter =
  FilingLedgerBaseFilter | `new-source:${string}` | `disposition-outcome:${string}`;

export interface FilingActivityRow {
  kind: FilingActivityKind;
  trackingNumber: string;
  tag: string;
  summary: string;
}

export interface CitedFilingRow {
  trackingNumber: string;
  summary: string;
  reference: boolean;
}

export interface StrictRows<T> {
  rows: T[];
  issues: string[];
}

export interface FilingLedgerEntry {
  trackingNumber: string;
  carrier: string;
  note?: string;
  activityKinds: FilingActivityKind[];
  activityTags: string[];
  activitySummaries: string[];
  cited: boolean;
  reference: boolean;
  sections: string[];
  summary: string;
  lane?: Lane;
  marketRegime?: MarketRegime;
  evidenceRole?: EvidenceRole;
  legalWriter?: string;
  program?: string;
}

export const FILING_ACTIVITY_LABELS: Record<FilingActivityKind, string> = {
  'new-filings': 'New filings',
  dispositions: 'Dispositions',
  'new-objections': 'New objection filings',
  'resolved-objections': 'Resolved objection filings',
};

export function filingStatusTags(filing: CitedFiling): string[] {
  if (filing.reference) return ['reference'];

  const text = filing.summary.toLowerCase();
  const tags: string[] = [];

  if (/\b(withdrawn|withdrawal)\b/.test(text)) tags.push('withdrawn');
  else if (/\b(returned|disapproved|rejected)\b/.test(text)) tags.push('returned');
  else if (/\bapproved|approval\b/.test(text)) tags.push('approved');
  else if (/\bfiled|file & use|received\b/.test(text)) tags.push('filed');
  else if (/\bpending|open|still pending|watch\b/.test(text)) tags.push('pending');

  // Keep these chips to concrete filing outcomes. Activity
  // chips already say "New filing", "New objection", and "Resolved
  // objection"; adding generic "new" or "objection" here made rows read as
  // overlapping labels rather than distinct facts.

  return tags.length ? tags.slice(0, 3) : ['cited'];
}

/** SERFF tracking numbers (WDRX-135001325) plus Florida IRFS state numbers
 * (FL-26-032368) — both resolve on the platform filing page. */
export const TRACKING_RE_SRC = '[A-Z]{4}-[A-Z]?\\d{8,11}|FL-\\d{2}-\\d{6}';
const FILING_ID_RE = new RegExp(`\\b(?:${TRACKING_RE_SRC})\\b`, 'g');

/** SERFF tracking-number prefix → carrier group (+ sublabel), from the named
 * competitors in manifest.json. Carriers with no stable prefix (most surplus-lines
 * writers) fall to "Other filings". */
const PREFIX_CARRIERS: Record<string, { carrier: string; note?: string }> = DESK.carriers;

function carrierFor(trackingNumber: string): { carrier: string; note?: string } {
  // FL IRFS numbers carry no carrier prefix — group them by state system.
  if (/^FL-\d/.test(trackingNumber)) return { carrier: 'Florida', note: 'IRFS' };
  const prefix = trackingNumber.slice(0, 4);
  return PREFIX_CARRIERS[prefix] ?? { carrier: 'Other filings' };
}

/** Strip markdown tokens for a plain-text one-liner. */
function plainText(line: string): string {
  return line
    .replace(/^[-*]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .trim();
}

/**
 * Extract the bold headline from a story line — the text inside the first
 * `**...**` pair. Returns the full plainText fallback if no bold is found.
 */
function extractHeadline(line: string): string {
  const m = line.match(/\*\*(.+?)\*\*/);
  if (m) {
    // Clean markdown links and backticks inside the headline
    return m[1]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/`([^`]*)`/g, '$1')
      .trim();
  }
  return plainText(line);
}

function summarize(line: string): string {
  const headline = extractHeadline(line);
  if (headline.length <= 200) return headline;
  const cut = headline.slice(0, 200);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 120 ? lastSpace : 200)}…`;
}

/**
 * Expand slash shorthand like `WDRX-135001097/1876/1976/1970` into full
 * tracking numbers (each suffix replaces the tail of the previous number).
 */
export function expandSlashSuffixes(base: string, rest: string): string[] {
  const out: string[] = [];
  let prev = base;
  const m = rest.match(/^(?:\/\d{3,11})+/);
  if (!m) return out;
  for (const seg of m[0].split('/').filter(Boolean)) {
    const full = /^\d{8,11}$/.test(seg)
      ? `${prev.slice(0, prev.indexOf('-') + 1)}${seg}`
      : prev.slice(0, prev.length - seg.length) + seg;
    out.push(full);
    prev = full;
  }
  return out;
}

/** Strict machine appendix rows. `(reference)` is valid only before the separator. */
const APPENDIX_LINE_RE = new RegExp(`^- (${TRACKING_RE_SRC})( \\(reference\\))? — (\\S.*)$`);
const ACTIVITY_LINE_RE = new RegExp(
  `^- (new filing|disposition|new objection letter|resolved objection thread): (${TRACKING_RE_SRC}) — ([^—]+\\S) — (\\S.*)$`,
);

function activityKind(label: string): FilingActivityKind {
  const normalized = label.toLowerCase();
  if (normalized === 'new filing') return 'new-filings';
  if (normalized === 'disposition') return 'dispositions';
  if (normalized === 'new objection letter') return 'new-objections';
  return 'resolved-objections';
}

function strictSectionRows<T>(
  md: string,
  heading: RegExp,
  parse: (line: string) => T | null,
  label: string,
): StrictRows<T> {
  const rows: T[] = [];
  const issues: string[] = [];
  let inSection = false;
  for (const rawLine of md.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('### ')) {
      inSection = heading.test(line.slice(4));
      continue;
    }
    if (!inSection || !line) continue;
    const row = parse(line);
    if (row) rows.push(row);
    else issues.push(`Malformed ${label} row: ${line}`);
  }
  return { rows, issues };
}

export function parseFilingActivityRows(md: string): StrictRows<FilingActivityRow> {
  return strictSectionRows(
    md,
    /^Filing activity$/,
    (line) => {
      const m = line.match(ACTIVITY_LINE_RE);
      if (!m) return null;
      return {
        kind: activityKind(m[1]),
        trackingNumber: m[2],
        tag: plainText(m[3]),
        summary: plainText(m[4]),
      };
    },
    'filing activity',
  );
}

export function citedFilingRows(md: string): StrictRows<CitedFilingRow> {
  return strictSectionRows(
    md,
    /^Cited filings$/,
    (line) => {
      const m = line.match(APPENDIX_LINE_RE);
      if (!m || m[3].startsWith('(reference)')) return null;
      return {
        trackingNumber: m[1],
        reference: Boolean(m[2]),
        summary: plainText(m[3]),
      };
    },
    'cited filings',
  );
}

export function filingActivity(md: string): FilingActivityRow[] {
  return parseFilingActivityRows(md).rows;
}

export const FILING_LEDGER_FILTER_LABELS: Record<FilingLedgerBaseFilter, string> = {
  all: 'All',
  cited: 'Cited',
  'new-filings': 'New filings',
  dispositions: 'Dispositions',
  objections: 'Objection filings',
  'new-objections': 'New objection filings',
  'resolved-objections': 'Resolved objection filings',
};

export function filingLedgerFilterLabel(
  entries: FilingLedgerEntry[],
  filter: FilingLedgerBaseFilter,
): string {
  if (
    filter === 'dispositions' &&
    entries.some((entry) => filingLedgerDispositionOutcome(entry) === 'Pending status')
  ) {
    return 'Status/dispositions';
  }
  return FILING_LEDGER_FILTER_LABELS[filter];
}

function filingActivityChip(kind: FilingActivityKind): string {
  if (kind === 'new-filings') return 'New filing';
  if (kind === 'dispositions') return 'Disposition';
  if (kind === 'new-objections') return 'New objection';
  return 'Resolved objection';
}

export function filingLedgerActivityChips(entry: FilingLedgerEntry): string[] {
  return entry.activityKinds.map(filingActivityChip);
}

export function filingLedgerStatusChips(entry: FilingLedgerEntry): string[] {
  const text = [entry.summary, ...entry.activityTags, ...entry.activitySummaries].join(' ');
  const tags = filingStatusTags({
    trackingNumber: entry.trackingNumber,
    sections: entry.sections,
    summary: text,
    mentions: 1,
    reference: entry.reference,
  });
  return tags.filter((tag) => tag !== 'reference' && tag !== 'cited');
}

function mergeUnique(list: string[], value: string) {
  if (value && !list.includes(value)) list.push(value);
}

const DISPOSITION_OUTCOME_LABELS = [
  'Approved',
  'Filed',
  'Withdrawn',
  'Informational',
  'Returned',
  'Pending status',
];

function tagLead(tag: string): string {
  return tag.split('·')[0].trim();
}

function filterKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function newSourceGroup(label: string): string {
  return DESK.sourceGroups[label] ?? label;
}

export function filingLedgerNewSource(entry: FilingLedgerEntry): string | null {
  if (!entry.activityKinds.includes('new-filings')) return null;
  for (const tag of entry.activityTags) {
    const lead = tagLead(tag);
    if (!lead || DISPOSITION_OUTCOME_LABELS.includes(lead)) continue;
    if (lead === 'New objection' || lead === 'Resolved') continue;
    return newSourceGroup(lead);
  }
  return entry.carrier ? newSourceGroup(entry.carrier) : null;
}

export function filingLedgerDispositionOutcome(entry: FilingLedgerEntry): string | null {
  if (!entry.activityKinds.includes('dispositions')) return null;
  for (const tag of entry.activityTags) {
    const lead = tagLead(tag);
    if (DISPOSITION_OUTCOME_LABELS.includes(lead)) return lead;
  }
  return null;
}

export interface FilingLedgerSubfilter {
  filter: FilingLedgerFilter;
  label: string;
}

export function filingLedgerSubfilters(
  entries: FilingLedgerEntry[],
  parent: FilingLedgerBaseFilter,
): FilingLedgerSubfilter[] {
  if (parent === 'new-filings') {
    const counts = new Map<string, { label: string; count: number }>();
    for (const entry of entries) {
      const label = filingLedgerNewSource(entry);
      if (!label) continue;
      const key = filterKey(label);
      const existing = counts.get(key);
      counts.set(key, { label, count: (existing?.count ?? 0) + 1 });
    }
    return [
      { filter: 'new-filings', label: 'All new filings' },
      ...[...counts.entries()]
        .sort((a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label))
        .map(([key, value]) => ({
          filter: `new-source:${key}` as const,
          label: value.label,
        })),
    ];
  }
  if (parent === 'dispositions') {
    const seen = new Set<string>();
    for (const entry of entries) {
      const label = filingLedgerDispositionOutcome(entry);
      if (label) seen.add(label);
    }
    return [
      {
        filter: 'dispositions',
        label: seen.has('Pending status') ? 'All status/dispositions' : 'All dispositions',
      },
      ...DISPOSITION_OUTCOME_LABELS.filter((label) => seen.has(label)).map((label) => ({
        filter: `disposition-outcome:${filterKey(label)}` as const,
        label,
      })),
    ];
  }
  if (parent === 'objections') {
    return [
      { filter: 'objections', label: 'All objection filings' },
      { filter: 'new-objections', label: 'New objection filings' },
      { filter: 'resolved-objections', label: 'Resolved objection filings' },
    ];
  }
  return [];
}

export function filingLedger(md: string, evidence: EvidenceItem[] = []): FilingLedgerEntry[] {
  const entries = new Map<string, FilingLedgerEntry>();
  const order = new Map<string, number>();
  let nextOrder = 0;

  function ensure(trackingNumber: string): FilingLedgerEntry {
    const existing = entries.get(trackingNumber);
    if (existing) return existing;
    const typed = evidence
      .filter(
        (item) =>
          item.source_kind === 'filing' &&
          item.filing_tracking_number === trackingNumber &&
          item.evidence_role === 'market' &&
          item.event_type !== 'reference',
      )
      .sort((a, b) => a.event_id.localeCompare(b.event_id) || a.id.localeCompare(b.id))[0];
    const reference = evidence
      .filter(
        (item) => item.source_kind === 'filing' && item.filing_tracking_number === trackingNumber,
      )
      .sort(
        (a, b) =>
          Number(a.evidence_role === 'market') - Number(b.evidence_role === 'market') ||
          a.event_id.localeCompare(b.event_id) ||
          a.id.localeCompare(b.id),
      )[0];
    const source = typed ?? reference;
    const fallback = carrierFor(trackingNumber);
    const carrier =
      source?.legal_writer ?? source?.program ?? source?.source_label ?? fallback.carrier;
    const note = source
      ? source.program && source.program !== carrier
        ? source.program
        : undefined
      : fallback.note;
    const entry: FilingLedgerEntry = {
      trackingNumber,
      carrier,
      note,
      activityKinds: [],
      activityTags: [],
      activitySummaries: [],
      cited: false,
      reference: false,
      sections: [],
      summary: '',
      lane: source?.lane,
      marketRegime: source?.market_regime,
      evidenceRole: source?.evidence_role,
      legalWriter: source?.legal_writer,
      program: source?.program,
    };
    entries.set(trackingNumber, entry);
    order.set(trackingNumber, nextOrder);
    nextOrder += 1;
    return entry;
  }

  for (const row of filingActivity(md)) {
    const entry = ensure(row.trackingNumber);
    if (!entry.activityKinds.includes(row.kind)) entry.activityKinds.push(row.kind);
    mergeUnique(entry.activityTags, row.tag);
    mergeUnique(entry.activitySummaries, row.summary);
    if (!entry.summary) entry.summary = row.summary;
  }

  for (const filing of extractCitations(md).flatMap((group) => group.filings)) {
    const entry = ensure(filing.trackingNumber);
    entry.cited = true;
    entry.reference = Boolean(filing.reference);
    entry.sections = filing.sections;
    entry.summary = filing.summary || entry.summary;
  }

  // The canonical appendix also contains activity-only and supporting sources.
  // They must remain navigable even when not mentioned in a selected story.
  for (const row of citedFilingRows(md).rows) {
    const entry = ensure(row.trackingNumber);
    entry.cited = true;
    entry.reference = row.reference;
    entry.summary = row.summary;
  }

  return [...entries.values()]
    .map((entry) => ({
      ...entry,
      summary: entry.summary || entry.activitySummaries[0] || 'No summary available.',
    }))
    .sort(
      (a, b) =>
        (order.get(a.trackingNumber) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(b.trackingNumber) ?? Number.MAX_SAFE_INTEGER),
    );
}

export function filterFilingLedger(
  entries: FilingLedgerEntry[],
  filter: FilingLedgerFilter,
): FilingLedgerEntry[] {
  if (filter === 'all') return entries;
  if (filter === 'cited') return entries.filter((entry) => entry.cited);
  if (filter.startsWith('new-source:')) {
    const key = filter.slice('new-source:'.length);
    return entries.filter((entry) => filterKey(filingLedgerNewSource(entry) ?? '') === key);
  }
  if (filter.startsWith('disposition-outcome:')) {
    const key = filter.slice('disposition-outcome:'.length);
    return entries.filter(
      (entry) => filterKey(filingLedgerDispositionOutcome(entry) ?? '') === key,
    );
  }
  if (filter === 'objections') {
    return entries.filter(
      (entry) =>
        entry.activityKinds.includes('new-objections') ||
        entry.activityKinds.includes('resolved-objections'),
    );
  }
  if (
    filter === 'new-filings' ||
    filter === 'dispositions' ||
    filter === 'new-objections' ||
    filter === 'resolved-objections'
  ) {
    return entries.filter((entry) => entry.activityKinds.includes(filter));
  }
  return [];
}

/** Tracking numbers marked `(reference)` in the appendix — cited as
 * supporting material, not tracked filings. The article linkifier skips
 * these so readers never land on a "Filing not found" page. */
export function referenceFilings(md: string): Set<string> {
  return new Set(
    citedFilingRows(md)
      .rows.filter((row) => row.reference)
      .map((row) => row.trackingNumber),
  );
}

export function extractCitations(md: string): CarrierGroup[] {
  const filings = new Map<string, CitedFiling>();
  const producerSummaries = new Map<string, string>();
  const referenceOnly = new Set<string>();
  for (const row of citedFilingRows(md).rows) {
    producerSummaries.set(row.trackingNumber, row.summary);
    if (row.reference) referenceOnly.add(row.trackingNumber);
  }

  let section = 'Header';
  let prevContentLine = '';

  for (const rawLine of readerProse(stripMachineSections(md)).split('\n')) {
    // Reader-facing pass first, so the one-line summaries never carry
    // machine cites or raw filenames (and section chips say "Open
    // questions", matching the reading surface).
    const line = readerProse(rawLine.trim());
    if (line.startsWith('### ')) {
      section = line.slice(4).trim();
      continue;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) continue;

    const seen: string[] = [];
    for (const m of line.matchAll(FILING_ID_RE)) {
      seen.push(m[0]);
      const after = line.slice((m.index ?? 0) + m[0].length);
      seen.push(...expandSlashSuffixes(m[0], after));
    }
    if (!seen.length) {
      // Track the last non-empty, non-citation line as context for
      // standalone citation paragraphs that follow.
      if (line.length > 10 && !line.startsWith('(')) prevContentLine = line;
      continue;
    }

    // When the line is a standalone citation paragraph (starts with "("),
    // use the preceding content line for the summary instead of the raw
    // citation text — gives readers story context, not filing references.
    const isCitationLine = /^\(/.test(line.trim());
    const summarySource = isCitationLine && prevContentLine ? prevContentLine : line;
    const summary = summarize(summarySource);

    for (const tn of seen) {
      const existing = filings.get(tn);
      if (existing) {
        existing.mentions += 1;
        if (!existing.sections.includes(section)) existing.sections.push(section);
      } else {
        filings.set(tn, { trackingNumber: tn, sections: [section], summary, mentions: 1 });
      }
    }

    // Update context tracker — citation lines don't replace context
    if (!isCitationLine && line.length > 10) prevContentLine = line;
  }

  // Producer-written summaries are authoritative; the heuristic summary
  // captured during the scan only survives where the appendix has no entry.
  for (const filing of filings.values()) {
    const authored = producerSummaries.get(filing.trackingNumber);
    filing.summary = authored ?? '';
    if (referenceOnly.has(filing.trackingNumber)) filing.reference = true;
  }

  const groups = new Map<string, CarrierGroup>();
  for (const filing of filings.values()) {
    const { carrier, note } = carrierFor(filing.trackingNumber);
    const key = note ? `${carrier} · ${note}` : carrier;
    let group = groups.get(key);
    if (!group) {
      group = { carrier, note, filings: [], mentions: 0 };
      groups.set(key, group);
    }
    group.filings.push(filing);
    group.mentions += filing.mentions;
  }

  return [...groups.values()].sort((a, b) => b.mentions - a.mentions);
}
