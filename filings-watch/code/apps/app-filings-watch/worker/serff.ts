import { type FilingUpdate, parseUpdate } from './filings';

type Fields = Record<string, unknown>;

function fields(value: unknown): Fields {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Fields)
    : {};
}

function optionalText(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function naicCode(value: unknown) {
  const code = typeof value === 'number' || typeof value === 'string' ? String(value) : '';
  return /^\d{1,10}$/.test(code) ? code : undefined;
}

function figure(value: unknown) {
  const raw = typeof value === 'number' ? String(value) : optionalText(value)?.replace(/[$,%\s]/gu, '');
  if (!raw || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return null;
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}

// Match Effective's filing-level calculation using the company rows at the time of the event.
function overallRate(value: unknown, field: string) {
  if (!Array.isArray(value)) return null;
  let total = 0;
  let count = 0;
  let weightedTotal = 0;
  let premiumTotal = 0;
  for (const entry of value) {
    const row = fields(entry);
    const rate = figure(row[field]);
    if (rate === null) continue;
    const premium = Math.abs(figure(row['Written Premium for this Program']) ?? 0);
    total += rate;
    count += 1;
    weightedTotal += rate * premium;
    premiumTotal += premium;
  }
  if (!count) return null;
  const result = premiumTotal ? weightedTotal / premiumTotal : total / count;
  return Number.isFinite(result) ? result : null;
}

const statusFields = ['disposition_status', 'state_status', 'filing_status'] as const;

export function parseDeliveredUpdate(value: unknown): FilingUpdate {
  const event = fields(value);
  if (event.type !== 'serff_filing_update') return parseUpdate(value);

  const payload = fields(event.payload);
  const metadata = fields(payload.metadata);
  const changes = fields(payload.changes);
  const kind = payload.event_subtype;
  const trackingNumber = payload.serff_tracking_number;
  if (event.subjectId != null && event.subjectId !== trackingNumber) {
    throw new Error('SERFF subject and tracking number must match.');
  }

  const statusChange = statusFields
    .map((field) => fields(changes[field]))
    .find((change) => optionalText(change.after) || optionalText(change.before));
  const rateRows = fields(changes['Company Rate Information']);
  const companies = Array.isArray(metadata.naic_company_codes) ? metadata.naic_company_codes : [];
  return parseUpdate({
    id: event.id,
    createdAt: event.createdAt,
    kind,
    trackingNumber,
    state: payload.state,
    company: metadata.company_name,
    product: metadata.insurance_product_name,
    line: optionalText(metadata.type_of_insurance) ?? payload.toi_code_normalized,
    filingType: payload.filing_type,
    naicGroup: naicCode(metadata.naic_group_code) ?? naicCode(payload.naic_group_code),
    naicCompanies: [...new Set([...companies, payload.naic_company_code].flatMap((value) => naicCode(value) ?? []))],
    status: statusChange
      ? optionalText(statusChange.after)
      : statusFields.map((field) => optionalText(metadata[field])).find(Boolean),
    previousStatus: optionalText(statusChange?.before),
    submittedOn: metadata.submission_date,
    requestedRate: overallRate(rateRows.after, 'Overall % Rate Impact'),
    previousRequestedRate: overallRate(rateRows.before, 'Overall % Rate Impact'),
    indicatedRate: overallRate(rateRows.after, 'Overall % Indicated Change'),
  });
}
