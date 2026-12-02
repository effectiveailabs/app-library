export const kinds = ['filing_discovered', 'rate_information_changed', 'status_changed'] as const;
export type Kind = (typeof kinds)[number];

export interface FilingUpdate {
  id: string;
  createdAt: string;
  kind: Kind;
  trackingNumber: string;
  state: string;
  company: string;
  product: string;
  line: string;
  filingType: string;
  naicGroup: string;
  naicCompanies: string[];
  status: string;
  previousStatus: string;
  submittedOn: string;
  requestedRate: number | null;
  previousRequestedRate: number | null;
  indicatedRate: number | null;
}

export interface UpdatesFeed {
  updates: FilingUpdate[];
  matches: Record<string, string[]>;
  hasOlder: boolean;
}

export interface Criteria {
  name: string;
  query?: string;
  kinds: Kind[];
  state: string;
  carrier: string;
  line: string;
  lineExact?: boolean;
  filingType: string;
  trackingNumber: string;
  minRate: number | null;
  approvalsOnly: boolean;
  emailAddress?: string | null;
}
export interface Watch extends Criteria {
  id: string;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Expected a JSON object.');
  }
  return value as Record<string, unknown>;
}

function str(row: Record<string, unknown>, key: string, required = false) {
  const value = row[key] ?? '';
  if (typeof value !== 'string' || value.length > 180 || (required && !value.trim())) {
    throw new Error(`Invalid ${key}.`);
  }
  return value.trim();
}

function rate(value: unknown) {
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('Rate must be a finite percentage.');
  }
  return value;
}

function kind(value: unknown): value is Kind {
  return typeof value === 'string' && kinds.some((item) => item === value);
}

function state(row: Record<string, unknown>, required = false) {
  const value = str(row, 'state', required).toUpperCase();
  if (value && !/^[A-Z]{2}$/.test(value)) throw new Error('Use a two-letter state code.');
  return value;
}

export function parseWatch(value: unknown): Criteria {
  const row = record(value);
  const selected = row.kinds;
  if (!Array.isArray(selected) || selected.length === 0 || selected.length > kinds.length || !selected.every(kind)) {
    throw new Error('Choose at least one update type.');
  }
  const emailAddress = str(row, 'emailAddress').toLowerCase();
  if (emailAddress && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
    throw new Error('Enter your Effective account email address.');
  }
  return {
    name: str(row, 'name', true),
    query: str(row, 'query'),
    kinds: [...new Set(selected)],
    state: state(row),
    carrier: str(row, 'carrier'),
    line: str(row, 'line'),
    lineExact: row.lineExact === true,
    filingType: str(row, 'filingType'),
    trackingNumber: str(row, 'trackingNumber'),
    minRate: rate(row.minRate),
    approvalsOnly: row.approvalsOnly === true,
    emailAddress: emailAddress || null,
  };
}

export function parseUpdate(value: unknown): FilingUpdate {
  const row = record(value);
  if (!kind(row.kind)) throw new Error('Unsupported filing update.');
  const createdAt = str(row, 'createdAt', true);
  if (!Number.isFinite(Date.parse(createdAt))) throw new Error('Invalid event date.');
  const companies = row.naicCompanies ?? [];
  if (!Array.isArray(companies) || companies.length > 200 ||
      !companies.every((code) => typeof code === 'string' && /^\d{1,10}$/.test(code))) {
    throw new Error('Invalid NAIC company codes.');
  }
  return {
    id: str(row, 'id', true),
    createdAt: new Date(createdAt).toISOString(),
    kind: row.kind,
    trackingNumber: str(row, 'trackingNumber', true),
    state: state(row, true),
    company: str(row, 'company'),
    product: str(row, 'product'),
    line: str(row, 'line'),
    filingType: str(row, 'filingType'),
    naicGroup: str(row, 'naicGroup'),
    naicCompanies: companies,
    status: str(row, 'status'),
    previousStatus: str(row, 'previousStatus'),
    submittedOn: str(row, 'submittedOn'),
    requestedRate: rate(row.requestedRate),
    previousRequestedRate: rate(row.previousRequestedRate),
    indicatedRate: rate(row.indicatedRate),
  };
}

export function matchesSearch(update: FilingUpdate, query: string) {
  const term = query.trim().toLowerCase();
  return !term || [
    update.trackingNumber, update.company, update.product, update.state, update.line, update.filingType,
  ].some((value) => value.toLowerCase().includes(term));
}

export function matchesWatch(update: FilingUpdate, watch: Criteria) {
  const carrier = watch.carrier.toLowerCase();
  const line = watch.line.toLowerCase();
  return matchesSearch(update, watch.query ?? '')
    && watch.kinds.includes(update.kind)
    && (!watch.approvalsOnly || update.kind !== 'status_changed' ||
      (/^(?:closed\s*[-–]\s*)?approved$/i.test(update.status) &&
        !/^(?:closed\s*[-–]\s*)?approved$/i.test(update.previousStatus)))
    && (!watch.state || update.state === watch.state)
    && (!carrier || update.company.toLowerCase().includes(carrier) || update.naicGroup === carrier ||
      update.naicCompanies.includes(carrier))
    && (!line || (watch.lineExact ? update.line.toLowerCase() === line : update.line.toLowerCase().includes(line)))
    && (!watch.filingType || update.filingType.toLowerCase().includes(watch.filingType.toLowerCase()))
    && (!watch.trackingNumber || update.trackingNumber.toLowerCase() === watch.trackingNumber.toLowerCase())
    && (watch.minRate === null || (update.requestedRate !== null && update.requestedRate >= watch.minRate));
}
