import {
  citedFilingRows,
  extractCitations,
  type filingActivity,
  parseFilingActivityRows,
} from './citations';
import { isLane, isProductForm } from './lanes';
import type {
  EvidenceEventType,
  EvidenceItem,
  EvidenceLedger,
  EvidenceProvenance,
  EvidenceRole,
  EvidenceSourceKind,
  FilingEventType,
  Lane,
  MarketRegime,
} from './types';

const TRACKING_NUMBER_RE = /^(?:[A-Z]{4}-[A-Z]?\d{8,11}|FL-\d{2}-\d{6})$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FILING_EVENT_TYPES: readonly FilingEventType[] = [
  'new filing',
  'disposition',
  'new objection letter',
  'resolved objection thread',
];
const NONFILING_EVENT_TYPES = [
  'launch',
  'expansion',
  'withdrawal',
  'regulatory decision',
  'market update',
  'reference',
] as const;
const EVENT_TYPES: readonly EvidenceEventType[] = [...FILING_EVENT_TYPES, ...NONFILING_EVENT_TYPES];
const SOURCE_KINDS: readonly EvidenceSourceKind[] = ['filing', 'artifact'];
const MARKET_REGIMES: readonly MarketRegime[] = ['admitted', 'es', 'unknown'];
const EVIDENCE_ROLES: readonly EvidenceRole[] = ['market', 'benchmark'];

export class EvidenceValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Edition evidence is invalid:\n${issues.map((issue) => `- ${issue}`).join('\n')}`);
    this.name = 'EvidenceValidationError';
    this.issues = issues;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasValue<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.includes(value as T);
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function parseProvenance(
  value: unknown,
  path: string,
  issues: string[],
): EvidenceProvenance | null {
  if (!isRecord(value)) {
    issues.push(`${path}.provenance must be an object.`);
    return null;
  }
  if (!validDate(value.retrieved_at)) {
    issues.push(`${path}.provenance.retrieved_at must be a valid YYYY-MM-DD date.`);
  }
  for (const key of ['url', 'document', 'page'] as const) {
    if (value[key] !== undefined && !isString(value[key])) {
      issues.push(`${path}.provenance.${key} must be a non-empty string.`);
    }
  }
  if (!validDate(value.retrieved_at)) return null;
  return {
    retrieved_at: value.retrieved_at,
    ...(isString(value.url) ? { url: value.url } : {}),
    ...(isString(value.document) ? { document: value.document } : {}),
    ...(isString(value.page) ? { page: value.page } : {}),
  };
}

function parseItem(value: unknown, index: number, issues: string[]): EvidenceItem | null {
  const path = `items[${index}]`;
  if (!isRecord(value)) {
    issues.push(`${path} must be an object.`);
    return null;
  }

  for (const key of ['id', 'event_id', 'source_label', 'summary'] as const) {
    if (!isString(value[key])) issues.push(`${path}.${key} must be a non-empty string.`);
  }
  if (!isLane(value.lane)) issues.push(`${path}.lane is invalid.`);
  if (!hasValue(SOURCE_KINDS, value.source_kind)) issues.push(`${path}.source_kind is invalid.`);
  if (!hasValue(EVENT_TYPES, value.event_type)) issues.push(`${path}.event_type is invalid.`);
  if (!validDate(value.event_date))
    issues.push(`${path}.event_date must be a valid YYYY-MM-DD date.`);
  if (!hasValue(MARKET_REGIMES, value.market_regime)) {
    issues.push(`${path}.market_regime is invalid.`);
  }
  if (!hasValue(EVIDENCE_ROLES, value.evidence_role)) {
    issues.push(`${path}.evidence_role is invalid.`);
  }
  if (value.product_form !== undefined && !isProductForm(value.product_form)) {
    issues.push(`${path}.product_form must be HO3, HO5, or HO6.`);
  }

  const provenance = parseProvenance(value.provenance, path, issues);
  if (value.source_kind === 'filing') {
    if (
      !isString(value.filing_tracking_number) ||
      !TRACKING_NUMBER_RE.test(value.filing_tracking_number)
    ) {
      issues.push(`${path}.filing_tracking_number must have a supported filing identifier format.`);
    }
    if (value.artifact_id !== undefined || value.artifact_page !== undefined) {
      issues.push(`${path} filing sources cannot contain artifact locators.`);
    }
  } else if (value.source_kind === 'artifact') {
    if (!isString(value.artifact_id) || !UUID_RE.test(value.artifact_id)) {
      issues.push(`${path}.artifact_id must have a valid UUID format.`);
    }
    if (
      value.artifact_page !== undefined &&
      (!Number.isInteger(value.artifact_page) || Number(value.artifact_page) <= 0)
    ) {
      issues.push(`${path}.artifact_page must be a positive integer.`);
    }
    if (value.filing_tracking_number !== undefined) {
      issues.push(`${path} artifact sources cannot contain filing locators.`);
    }
  }

  for (const key of ['legal_writer', 'program', 'state'] as const) {
    if (value[key] !== undefined && !isString(value[key])) {
      issues.push(`${path}.${key} must be a non-empty string.`);
    }
  }

  const id = value.id;
  const eventId = value.event_id;
  const lane = value.lane;
  const sourceKind = value.source_kind;
  const eventType = value.event_type;
  const eventDate = value.event_date;
  const marketRegime = value.market_regime;
  const evidenceRole = value.evidence_role;
  const sourceLabel = value.source_label;
  const summary = value.summary;
  if (
    !isString(id) ||
    !isString(eventId) ||
    !isLane(lane) ||
    !hasValue(SOURCE_KINDS, sourceKind) ||
    !hasValue(EVENT_TYPES, eventType) ||
    !validDate(eventDate) ||
    !hasValue(MARKET_REGIMES, marketRegime) ||
    !hasValue(EVIDENCE_ROLES, evidenceRole) ||
    !isString(sourceLabel) ||
    !isString(summary) ||
    !provenance
  )
    return null;

  return {
    id,
    event_id: eventId,
    lane,
    source_kind: sourceKind,
    event_type: eventType,
    event_date: eventDate,
    market_regime: marketRegime,
    evidence_role: evidenceRole,
    source_label: sourceLabel,
    summary,
    provenance,
    ...(isString(value.filing_tracking_number)
      ? { filing_tracking_number: value.filing_tracking_number }
      : {}),
    ...(isString(value.artifact_id) ? { artifact_id: value.artifact_id } : {}),
    ...(Number.isInteger(value.artifact_page)
      ? { artifact_page: Number(value.artifact_page) }
      : {}),
    ...(isString(value.legal_writer) ? { legal_writer: value.legal_writer } : {}),
    ...(isString(value.program) ? { program: value.program } : {}),
    ...(isString(value.state) ? { state: value.state } : {}),
    ...(isProductForm(value.product_form) ? { product_form: value.product_form } : {}),
  };
}

function evidenceBlock(markdown: string): string | null {
  const match = markdown.match(
    /^### Evidence ledger\s*\n+```json\s*\n([\s\S]*?)\n```\s*(?=\n### |\n*$)/m,
  );
  return match?.[1] ?? null;
}

function eventMetadata(item: EvidenceItem): string {
  return JSON.stringify({
    lane: item.lane,
    event_type: item.event_type,
    event_date: item.event_date,
    market_regime: item.market_regime,
    evidence_role: item.evidence_role,
    legal_writer: item.legal_writer ?? null,
    program: item.program ?? null,
    state: item.state ?? null,
    product_form: item.product_form ?? null,
    summary: item.summary,
  });
}

function activityLabel(kind: ReturnType<typeof filingActivity>[number]['kind']): FilingEventType {
  if (kind === 'new-filings') return 'new filing';
  if (kind === 'dispositions') return 'disposition';
  if (kind === 'new-objections') return 'new objection letter';
  return 'resolved objection thread';
}

function headlineCounts(markdown: string, issues: string[]): Map<FilingEventType, number> {
  const lines = [...markdown.matchAll(/^\*\*Week counts:\*\*\s*(.*)$/gm)];
  if (lines.length !== 1) {
    issues.push(`Edition must contain exactly one Week counts line; found ${lines.length}.`);
    return new Map();
  }
  const match = lines[0][1].match(
    /^(\d+) new filings · (\d+) dispositions · (\d+) new objection letters · (\d+) objection threads resolved$/,
  );
  if (!match) {
    issues.push(
      'Week counts must use exactly: N new filings · N dispositions · N new objection letters · N objection threads resolved.',
    );
    return new Map();
  }
  return new Map([
    ['new filing', Number(match[1])],
    ['disposition', Number(match[2])],
    ['new objection letter', Number(match[3])],
    ['resolved objection thread', Number(match[4])],
  ]);
}

export function isFilingEventType(value: EvidenceEventType): value is FilingEventType {
  return FILING_EVENT_TYPES.includes(value as FilingEventType);
}

export function isNonfilingEvent(item: EvidenceItem): boolean {
  return item.event_type !== 'reference' && !isFilingEventType(item.event_type);
}

export function evidenceEvents(items: EvidenceItem[]): EvidenceItem[][] {
  const grouped = new Map<string, EvidenceItem[]>();
  for (const item of items) {
    const group = grouped.get(item.event_id);
    if (group) group.push(item);
    else grouped.set(item.event_id, [item]);
  }
  return [...grouped.values()].filter((group) => group[0].event_type !== 'reference');
}

function sourceLocator(item: EvidenceItem): string {
  return item.source_kind === 'filing'
    ? (item.filing_tracking_number ?? '')
    : `${item.artifact_id ?? ''}:page=${item.artifact_page ?? ''}`;
}

function multiset<T>(values: T[], key: (value: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) {
    const identity = key(value);
    counts.set(identity, (counts.get(identity) ?? 0) + 1);
  }
  return counts;
}

function compareMultisets(
  left: Map<string, number>,
  right: Map<string, number>,
  leftLabel: string,
  rightLabel: string,
  issues: string[],
) {
  for (const [key, count] of left) {
    if ((right.get(key) ?? 0) !== count) {
      issues.push(
        `${leftLabel} has ${count} row(s) for ${key}; ${rightLabel} has ${right.get(key) ?? 0}.`,
      );
    }
  }
  for (const [key, count] of right) {
    if (!left.has(key)) issues.push(`${rightLabel} has ${count} unmatched row(s) for ${key}.`);
  }
}

const DISPOSITION_OUTCOMES = new Set([
  'APPROVED',
  'FILED',
  'ACKNOWLEDGED',
  'INFORMATIONAL',
  'WITHDRAWN',
  'REJECTED',
]);

function validateDispositionBreakdown(
  markdown: string,
  activity: ReturnType<typeof filingActivity>,
  dispositionCount: number,
  issues: string[],
) {
  const lines = [...markdown.matchAll(/^Dispositions:\s*(.*)$/gm)];
  if (dispositionCount === 0) {
    if (lines.length > 0) issues.push('Zero dispositions must omit the Dispositions breakdown.');
    return;
  }
  if (lines.length !== 1) {
    issues.push(
      `Nonzero dispositions require exactly one Dispositions breakdown; found ${lines.length}.`,
    );
    return;
  }
  const declared = new Map<string, number>();
  for (const part of lines[0][1].replace(/\.$/, '').split(',')) {
    const match = part
      .trim()
      .match(/^(\d+) (APPROVED|FILED|ACKNOWLEDGED|INFORMATIONAL|WITHDRAWN|REJECTED)$/);
    if (!match) {
      issues.push(`Malformed or unknown disposition breakdown entry: ${part.trim()}.`);
      continue;
    }
    if (declared.has(match[2]))
      issues.push(`Duplicate disposition breakdown outcome: ${match[2]}.`);
    if (Number(match[1]) <= 0) {
      issues.push(`Disposition breakdown entries must be positive: ${match[2]}.`);
    }
    declared.set(match[2], Number(match[1]));
  }
  const observed = new Map<string, number>();
  for (const row of activity.filter((entry) => entry.kind === 'dispositions')) {
    const outcome = row.tag.split('·')[0].trim().toUpperCase();
    if (!DISPOSITION_OUTCOMES.has(outcome)) {
      issues.push(`Unknown disposition activity outcome: ${outcome}.`);
      continue;
    }
    observed.set(outcome, (observed.get(outcome) ?? 0) + 1);
  }
  compareMultisets(declared, observed, 'Disposition breakdown', 'Filing activity', issues);
  const sum = [...declared.values()].reduce((total, count) => total + count, 0);
  if (sum !== dispositionCount) {
    issues.push(`Disposition breakdown sums to ${sum}; Week counts declares ${dispositionCount}.`);
  }
}

function validateOverlap(markdown: string, groups: EvidenceItem[][], issues: string[]) {
  const lines = [...markdown.matchAll(/^Overlap: (.*)$/gm)];
  if (lines.length !== 1) {
    issues.push(`Edition must contain exactly one Overlap line; found ${lines.length}.`);
    return;
  }
  const match = lines[0][1].match(/^(\d+) filings submitted and disposed in this window\.$/);
  if (!match) {
    issues.push(
      'Overlap line must use exactly: Overlap: N filings submitted and disposed in this window.',
    );
    return;
  }
  const tracking = (type: FilingEventType) =>
    new Set(
      groups
        .filter((group) => group[0].evidence_role === 'market' && group[0].event_type === type)
        .flatMap((group) =>
          group
            .filter((item) => item.source_kind === 'filing')
            .map((item) => item.filing_tracking_number)
            .filter((value): value is string => Boolean(value)),
        ),
    );
  const submitted = tracking('new filing');
  const disposed = tracking('disposition');
  const observed = [...submitted].filter((value) => disposed.has(value)).length;
  if (Number(match[1]) !== observed) {
    issues.push(`Overlap declares ${match[1]}; evidence ledger intersection has ${observed}.`);
  }
}

export function parseEvidenceLedger(markdown: string, lanes: Lane[]): EvidenceLedger {
  const issues: string[] = [];
  for (const heading of ['Filing activity', 'Cited filings', 'Evidence ledger']) {
    const count = markdown.split('\n').filter((line) => line.trimEnd() === `### ${heading}`).length;
    if (count !== 1) issues.push(`Edition must contain exactly one ${heading} heading.`);
  }
  const block = evidenceBlock(markdown);
  if (block === null)
    throw new EvidenceValidationError(['Missing hidden ### Evidence ledger JSON block.']);

  let raw: unknown;
  try {
    raw = JSON.parse(block);
  } catch {
    throw new EvidenceValidationError(['Evidence ledger must contain valid JSON.']);
  }
  if (!isRecord(raw)) throw new EvidenceValidationError(['Evidence ledger must be an object.']);
  if (raw.schema_version !== 1) issues.push('Evidence ledger schema_version must be 1.');
  if (!Array.isArray(raw.items)) issues.push('Evidence ledger items must be an array.');
  const items = Array.isArray(raw.items)
    ? raw.items.map((item, index) => parseItem(item, index, issues)).filter((item) => item !== null)
    : [];

  const ids = new Set<string>();
  const sourcePairs = new Set<string>();
  const eventMetadataById = new Map<string, string>();
  for (const item of items) {
    if (ids.has(item.id)) issues.push(`Duplicate evidence item id: ${item.id}.`);
    ids.add(item.id);
    const sourcePair = `${item.event_id}:${item.source_kind}:${sourceLocator(item)}`;
    if (sourcePairs.has(sourcePair)) {
      issues.push(
        `Duplicate event source locator for ${item.event_id}: ${item.source_kind} ${sourceLocator(item)}.`,
      );
    }
    sourcePairs.add(sourcePair);
    if (!lanes.includes(item.lane))
      issues.push(`Evidence item ${item.id} uses undeclared lane ${item.lane}.`);
    if (item.product_form !== undefined) {
      issues.push(
        `Evidence ${item.id} cannot use product_form; this desk has no form-level lanes.`,
      );
    }
    const metadata = eventMetadata(item);
    const prior = eventMetadataById.get(item.event_id);
    if (prior && prior !== metadata) {
      issues.push(`Event ${item.event_id} has conflicting metadata across sources.`);
    } else {
      eventMetadataById.set(item.event_id, metadata);
    }
  }

  const grouped = new Map<string, EvidenceItem[]>();
  for (const item of items) {
    const group = grouped.get(item.event_id);
    if (group) group.push(item);
    else grouped.set(item.event_id, [item]);
  }
  for (const [eventId, group] of grouped) {
    const event = group[0];
    if (isFilingEventType(event.event_type)) {
      const filingSources = group.filter((item) => item.source_kind === 'filing');
      if (filingSources.length === 0) {
        issues.push(`Filing event ${eventId} must contain a typed filing source.`);
      }
      const trackingNumbers = new Set(
        filingSources.map((item) => item.filing_tracking_number).filter(Boolean),
      );
      if (trackingNumbers.size > 1) {
        issues.push(`Filing event ${eventId} contains conflicting filing tracking numbers.`);
      }
    } else if (
      event.event_type !== 'reference' &&
      !group.some((item) => item.source_kind === 'artifact')
    ) {
      issues.push(`Observed nonfiling event ${eventId} must contain an artifact source.`);
    }
  }
  const filingSources = items.filter(
    (item) => item.source_kind === 'filing' && item.filing_tracking_number,
  );
  const filingMetadata = new Map<string, string>();
  for (const item of filingSources) {
    const trackingNumber = item.filing_tracking_number as string;
    const metadata = JSON.stringify({
      lane: item.lane,
      market_regime: item.market_regime,
      evidence_role: item.evidence_role,
      legal_writer: item.legal_writer ?? null,
      program: item.program ?? null,
      state: item.state ?? null,
      product_form: item.product_form ?? null,
    });
    const prior = filingMetadata.get(trackingNumber);
    if (prior && prior !== metadata) {
      issues.push(`Filing ${trackingNumber} has contradictory metadata across event groups.`);
    } else {
      filingMetadata.set(trackingNumber, metadata);
    }
  }

  const strictActivity = parseFilingActivityRows(markdown);
  const strictCited = citedFilingRows(markdown);
  issues.push(...strictActivity.issues, ...strictCited.issues);
  const activity = strictActivity.rows;
  const activityIdentities = new Set<string>();
  for (const row of activity) {
    const identity = JSON.stringify([row.kind, row.trackingNumber, row.tag, row.summary]);
    if (activityIdentities.has(identity)) {
      issues.push(`Duplicate filing activity row: ${row.trackingNumber} ${row.summary}`);
    }
    activityIdentities.add(identity);
  }
  const citedDuplicates = new Set<string>();
  const citedSeen = new Set<string>();
  for (const row of strictCited.rows) {
    if (citedSeen.has(row.trackingNumber)) citedDuplicates.add(row.trackingNumber);
    citedSeen.add(row.trackingNumber);
  }
  for (const trackingNumber of citedDuplicates) {
    issues.push(`Duplicate cited-filings row: ${trackingNumber}.`);
  }

  const evidenceTrackingNumbers = new Set(
    filingSources.map((item) => item.filing_tracking_number as string),
  );
  const articleTrackingNumbers = new Set(
    extractCitations(markdown).flatMap((group) =>
      group.filings.map((filing) => filing.trackingNumber),
    ),
  );
  const requiredCitedTrackingNumbers = new Set([
    ...articleTrackingNumbers,
    ...activity.map((row) => row.trackingNumber),
  ]);
  for (const trackingNumber of requiredCitedTrackingNumbers) {
    if (!evidenceTrackingNumbers.has(trackingNumber)) {
      issues.push(`Filing ${trackingNumber} has no typed filing evidence.`);
    }
    if (!citedSeen.has(trackingNumber)) {
      issues.push(`Filing ${trackingNumber} has no exact cited-filings row.`);
    }
  }
  for (const row of strictCited.rows) {
    if (!evidenceTrackingNumbers.has(row.trackingNumber)) {
      issues.push(`Cited filing ${row.trackingNumber} has no typed filing evidence.`);
    }
    const matching = filingSources.filter(
      (item) => item.filing_tracking_number === row.trackingNumber,
    );
    const referenceOnly =
      matching.length > 0 && matching.every((item) => item.event_type === 'reference');
    if (row.reference !== referenceOnly) {
      issues.push(`Cited filing ${row.trackingNumber} has an inconsistent reference marker.`);
    }
  }
  for (const trackingNumber of evidenceTrackingNumbers) {
    if (!citedSeen.has(trackingNumber)) {
      issues.push(`Typed filing evidence ${trackingNumber} has no cited-filings row.`);
    }
  }

  const marketFilingEvents = [...grouped.values()].filter(
    (group) => group[0].evidence_role === 'market' && isFilingEventType(group[0].event_type),
  );
  const evidenceActivity = marketFilingEvents.flatMap((group) => {
    const event = group[0];
    const trackingNumber = group.find(
      (item) => item.source_kind === 'filing',
    )?.filing_tracking_number;
    return trackingNumber
      ? [{ eventType: event.event_type as FilingEventType, trackingNumber, summary: event.summary }]
      : [];
  });
  compareMultisets(
    multiset(activity, (row) =>
      JSON.stringify([activityLabel(row.kind), row.trackingNumber, row.summary]),
    ),
    multiset(evidenceActivity, (row) =>
      JSON.stringify([row.eventType, row.trackingNumber, row.summary]),
    ),
    'Filing activity',
    'Market filing evidence',
    issues,
  );

  const counts = headlineCounts(markdown, issues);
  for (const [eventType, declared] of counts) {
    const observed = marketFilingEvents.filter((group) => group[0].event_type === eventType).length;
    if (declared !== observed) {
      issues.push(`Week count for ${eventType} is ${declared}; evidence ledger has ${observed}.`);
    }
  }
  validateDispositionBreakdown(markdown, activity, counts.get('disposition') ?? 0, issues);
  validateOverlap(markdown, [...grouped.values()], issues);

  if (issues.length) throw new EvidenceValidationError(issues);
  return { schema_version: 1, items };
}
