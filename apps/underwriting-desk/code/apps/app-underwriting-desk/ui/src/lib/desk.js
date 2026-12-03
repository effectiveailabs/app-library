// The desk's state and every call it makes to Effective's API v2, as the signed-in
// person. The program decides: what a submission still needs, who may answer it,
// when it is referred or outside appetite, and what it costs. The desk reads that
// from each submission and writes the underwriter's answers, quotes and decisions
// back to the submission's log.
import { useSyncExternalStore } from 'react';
import { CUSTOMER, outcomeLabel, pathLabel, roleLabel } from '@/customer';
import { apiFetch as liveFetch } from './api';

// `pnpm demo` answers every call from the made-up sample in src/demo; a published app calls
// Effective. The sample is imported only in demo mode, so it never ships in a release build.
const apiFetch =
  import.meta.env.MODE === 'demo'
    ? async (path, init) => (await import('@/demo/server')).demoFetch(path, init)
    : liveFetch;

// ---- Board ------------------------------------------------------------------------

export const COLUMNS = [
  { id: 'new', title: 'New', hint: 'Received, or its documents are being read' },
  { id: 'info', title: 'Needs information', hint: 'Waiting on the broker' },
  { id: 'review', title: 'In review', hint: 'Waiting on the underwriter' },
  { id: 'referred', title: 'Referred', hint: 'A rule waits for a sign-off' },
  { id: 'ready', title: 'Ready', hint: 'Ready to quote, or quoted' },
  { id: 'declined', title: 'Declined', hint: 'Declined, or outside appetite' },
  { id: 'done', title: 'Bound', hint: 'Bound or closed' },
];
export const TONE = {
  new: 'secondary',
  info: 'warning',
  review: 'info',
  referred: 'violet',
  ready: 'success',
  declined: 'danger',
  done: 'outline',
};
const COLUMN_OF_STAGE = {
  received: 'new',
  extracting: 'new',
  needs_info: 'info',
  needs_review: 'review',
  referred: 'referred',
  ready_to_quote: 'ready',
  quoted: 'ready',
  ineligible: 'declined',
  declined: 'declined',
  bound: 'done',
  closed: 'done',
};
export const STAGE_TEXT = {
  received: 'Received',
  extracting: 'Reading documents',
  needs_info: 'Needs information',
  needs_review: 'In review',
  referred: 'Referred',
  ineligible: 'Outside appetite',
  ready_to_quote: 'Ready to quote',
  quoted: 'Quoted',
  bound: 'Bound',
  declined: 'Declined',
  closed: 'Closed',
};
export const stageText = (stage) =>
  STAGE_TEXT[stage] ?? cap(String(stage ?? '').replace(/_/g, ' '));

export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The sign-offs a submission waits on. */
export const signoffsOf = (sub) => (sub?.questions ?? []).filter((q) => q.kind === 'signoff');
/** The inputs it still needs a value for. */
export const inputsOf = (sub) => (sub?.questions ?? []).filter((q) => q.kind !== 'signoff');
/** The quote that stands, if one does: the latest. */
export const standingQuote = (sub) => [...(sub?.quotes ?? [])].reverse().find((q) => q.stands);
export const isFinal = (sub) => ['bound', 'declined', 'closed'].includes(sub?.stage);

/** Where a submission sits on the board, and the next step in words. */
export function standing(sub) {
  const col = COLUMN_OF_STAGE[sub.stage] ?? 'review';
  const first = (awaiting) =>
    sub.outstanding?.find((o) => o.awaiting === awaiting && o.severity === 'blocking') ??
    sub.outstanding?.find((o) => o.awaiting === awaiting);
  const open = inputsOf(sub).length;
  let why;
  switch (sub.stage) {
    case 'extracting':
      why = 'Reading the broker’s documents';
      break;
    case 'needs_info':
      why = first('broker')?.label ?? 'Waiting on the broker';
      break;
    case 'needs_review':
      why = first('underwriter')?.label ?? 'Check what the documents gave';
      break;
    case 'referred': {
      const s = signoffsOf(sub)[0];
      why = s ? `${roleLabel(s.role)} sign-off: ${s.because ?? pathLabel(s.path)}` : 'Referred';
      break;
    }
    case 'ineligible':
      why = sub.declines?.[0]?.message ?? 'A rule declines it';
      break;
    case 'ready_to_quote':
      why = 'Ready to quote';
      break;
    case 'quoted': {
      const q = standingQuote(sub);
      why = q ? `Quote ${q.name} stands: bind it or quote again` : 'Quoted';
      break;
    }
    case 'bound':
      why = 'Bound';
      break;
    case 'declined':
      why = 'Declined';
      break;
    case 'closed':
      why = 'Closed';
      break;
    default:
      why = open
        ? `${plural(open, 'answer')} still needed`
        : sub.latestExtraction
          ? 'Check what the documents gave'
          : 'Add the broker’s documents';
  }
  return { col, why };
}

// ---- Storage ----------------------------------------------------------------------

// Every app on a tenant shares one origin, so the keys carry this app's base
// path: a second copy of the desk never starts on this one's program.
const storeKey = (key) => `desk:${import.meta.env.BASE_URL}:${key}`;

export const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(storeKey(key));
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(storeKey(key), JSON.stringify(value));
    } catch {
      // Private windows: the desk still works, it just forgets.
    }
  },
};

// ---- State ------------------------------------------------------------------------

export const S = {
  programs: null,
  programsError: null,
  programId: store.get('programId'),
  readiness: null,
  roles: null,
  contract: null,
  subs: null,
  details: new Map(),
  // The contract of the release the open submission is on, when it is not the program's latest.
  viewContract: null,
  contracts: new Map(),
  loadedAt: 0,
  version: 0,
};

const listeners = new Set();
export function bump() {
  S.version++;
  for (const l of listeners) l();
}
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useDesk = () => {
  useSyncExternalStore(subscribe, () => S.version);
  return S;
};

// ---- API --------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(status, body) {
    const message =
      (typeof body?.error === 'string' ? body.error : body?.error?.message) ??
      body?.message ??
      `HTTP ${status}`;
    super(message);
    this.status = status;
    this.code = body?.code ?? body?.error?.code ?? null;
    this.body = body;
    this.details = Array.isArray(body?.details) ? body.details : [];
  }
}

async function send(relative, init) {
  for (let attempt = 0; ; attempt++) {
    const res = await apiFetch(relative, init);
    const text = await res.text();
    if (res.status === 429 && attempt < 5) {
      const wait = Number(res.headers.get('retry-after')) || 2;
      await new Promise((r) => setTimeout(r, Math.min(wait, 30) * 1000));
      continue;
    }
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) throw new ApiError(res.status, json ?? { message: text.slice(0, 300) });
    return json ?? text;
  }
}

/** A read, or a write that needs no idempotency key: through the platform's own /api/v2 passthrough. */
export function api(method, path, { query, body } = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  return send(`v2${path}${params.size ? `?${params}` : ''}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/**
 * A write the API takes only with an Idempotency-Key: through this app's worker,
 * which sends the key on (worker/app_backend.py). One key per action the person
 * takes, so a retry of the same action never writes twice.
 */
export function write(path, body = {}, idempotencyKey = crypto.randomUUID()) {
  return send('desk/write', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path: `/api/v2${path}`, body, idempotencyKey }),
  });
}

async function all(path, key, query = {}, limit = 50) {
  const out = [];
  let cursor;
  do {
    const page = await api('GET', path, { query: { ...query, limit, cursor } });
    out.push(...page[key]);
    cursor = page.nextCursor;
  } while (cursor && out.length < 1000);
  return out;
}

async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift());
    }),
  );
}

const PROBLEMS = {
  feature_not_enabled: 'Underwriting is not turned on for this workspace.',
  no_program_role: 'You hold no role on this program. Ask its owner to give you one.',
  acceptance_not_allowed: 'This workspace keeps the program’s rulings to a person in Effective.',
  conflict:
    'The submission changed since you read it. It has been reloaded: check it and try again.',
  program_required: 'Choose a program for the submission.',
  control_number_taken: 'Another submission already has this reference.',
};

export function problemText(error) {
  if (!(error instanceof ApiError)) return error?.message ?? String(error);
  if (PROBLEMS[error.code]) return PROBLEMS[error.code];
  const items = error.details.map((d) => d.message);
  return items.length ? `${error.message}: ${items.join('; ')}` : error.message;
}

// ---- Programs ---------------------------------------------------------------------

export const program = () => S.programs?.find((p) => p.id === S.programId) ?? null;

/** The programs the desk quotes: the ones customer.js names, else every guideline program the person can read. */
export async function loadPrograms() {
  if (!S.programs) {
    if (CUSTOMER.programs.length) S.programs = CUSTOMER.programs;
    else
      try {
        S.programs = (await all('/rsl', 'programs', {}, 200))
          .filter((p) => p.component === 'guideline' && p.latestReleaseVersion)
          .map((p) => ({ id: p.id, name: p.id }));
      } catch (error) {
        S.programs = [];
        S.programsError = error;
      }
  }
  if (!S.programs.some((p) => p.id === S.programId)) {
    const preferred =
      S.programs.find((p) => p.id === CUSTOMER.defaultProgramId) ??
      (CUSTOMER.programs.length ? null : await latestWorked());
    S.programId = (preferred ?? S.programs[0])?.id ?? null;
  }
  return S.programs;
}

/** With no program configured, the one the workspace's latest submission is on: a program the desk works. */
async function latestWorked() {
  try {
    const { submissions } = await api('GET', SUBS, { query: { limit: 50 } });
    const ids = submissions
      .filter((x) => x.programId)
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
      .map((x) => x.programId);
    return S.programs.find((p) => p.id === ids[0]) ?? null;
  } catch {
    return null;
  }
}

/** What the program asks and who decides: its readiness for this person, its roles and its contract. */
export async function loadProgram() {
  S.readiness = S.roles = S.contract = null;
  const programId = S.programId;
  if (!programId) return;
  const id = encodeURIComponent(programId);
  const [readiness, roles, contract] = await Promise.allSettled([
    api('GET', `/insurance/underwriting/programs/${id}/readiness`),
    api('GET', `/rsl/${id}/roles`),
    api('GET', `/rsl/${id}/contract`),
  ]);
  // The person chose another program while this one loaded: its answers are no longer wanted.
  if (S.programId !== programId) return;
  if (readiness.status === 'rejected') throw readiness.reason;
  S.readiness = readiness.value;
  S.roles = roles.status === 'fulfilled' ? roles.value.roles : null;
  S.contract = contract.status === 'fulfilled' ? (contract.value.contract ?? null) : null;
}

export function chooseProgram(id) {
  S.programId = id;
  store.set('programId', id);
  S.subs = null;
  S.readiness = S.roles = S.contract = null;
  bump();
}

/** The contract the open submission is read with: its own release's, else the program's latest. */
const contract = () => S.viewContract ?? S.contract;

/**
 * Reads a submission with the program it is on and the release it was made on: the desk's
 * program follows the submission, and its contract is that release's, which can differ
 * from the latest in its inputs, choices and referral reasons.
 */
export async function openSubmission(sub) {
  if (
    sub.programId &&
    sub.programId !== S.programId &&
    S.programs?.some((p) => p.id === sub.programId)
  ) {
    chooseProgram(sub.programId);
    await loadProgram();
  }
  S.viewContract = null;
  const latest = S.readiness?.releaseVersion;
  if (sub.programId && sub.releaseVersion && sub.releaseVersion !== latest) {
    const key = `${sub.programId}@${sub.releaseVersion}`;
    if (!S.contracts.has(key))
      try {
        const reply = await api(
          'GET',
          `/rsl/${encodeURIComponent(sub.programId)}/releases/${sub.releaseVersion}/contract`,
        );
        S.contracts.set(key, reply.contract ?? null);
      } catch {
        S.contracts.set(key, null);
      }
    S.viewContract = S.contracts.get(key);
  }
  bump();
}

/** Whether the submission's proposals can be ruled on: they are its latest extraction's, and it has finished. */
export const extractionDone = (sub) => sub?.latestExtraction?.status === 'completed';

/** The roles the signed-in person holds on the program. */
export const heldRoles = () => S.readiness?.roles ?? [];

/** Whether the person may answer for `role`: they hold it, or a role that acts for it. Unknown, the API decides. */
export function mayAct(role) {
  if (!S.readiness) return true;
  const held = heldRoles();
  // An input any role may answer still needs a role: the log takes nothing from someone with none.
  if (!role) return held.length > 0;
  if (held.includes(role)) return true;
  if (!S.roles) return held.length > 0;
  return S.roles.some((r) => held.includes(r.name) && r.actsFor?.includes(role));
}

/** Whether the person may take the program's act of this kind: offer (quote), accept (bind) or refuse (decline). */
export const mayTake = (kind) => mayAct(S.readiness?.acts?.find((a) => a.kind === kind)?.role);

/** The reasons a referral's sign-off may give, where the contract lists them. */
export function referralReasons(name) {
  const referral = contract()?.referrals?.find((r) => r.name === name);
  return (Array.isArray(referral?.reasons) ? referral.reasons : [])
    .map((r) => (typeof r === 'string' ? r : (r?.code ?? r?.name)))
    .filter(Boolean);
}

/**
 * The inputs a submission starts from before it has a log: the program's required
 * inputs, as questions. The log, and so the program's own questions, begins with
 * the first value written.
 */
export function startingInputs(sub) {
  if (sub.log || isFinal(sub)) return [];
  const q = contract()?.questions;
  return (q?.required ?? []).map((name) => ({
    path: name,
    kind: 'input',
    role: q.properties?.[name]?.['x-rsl-role'] ?? null,
    proposed: [],
  }));
}

/** The program's top-level inputs, in its own order, that a person may set: [{ path, role }]. */
export function programInputs() {
  const q = contract()?.questions;
  if (!q?.properties) return [];
  return (q['x-order'] ?? Object.keys(q.properties)).map((name) => ({
    path: name,
    kind: 'input',
    role: q.properties[name]?.['x-rsl-role'] ?? null,
    proposed: [],
  }));
}

/** An input's schema in the contract, where it can be found: its type and choices. */
export function inputSchema(path) {
  let node = contract()?.questions;
  const defs = node?.$defs ?? {};
  // Follows $refs, and reads "this or null" (anyOf/oneOf with a null branch) as "this".
  const deref = (n, depth = 0) => {
    let x = n;
    for (let i = 0; i < 8 && x?.$ref; i++) x = defs[x.$ref.split('/').pop()];
    const branches = x?.anyOf ?? x?.oneOf;
    if (!branches || depth > 4) return x;
    const real = branches.map((b) => deref(b, depth + 1)).filter((b) => b && b.type !== 'null');
    if (real.length === 1)
      return { ...real[0], ...(x.default !== undefined ? { default: x.default } : {}) };
    if (real.length && real.every((b) => 'const' in b)) return { enum: real.map((b) => b.const) };
    if (real.length && real.every((b) => Array.isArray(b.enum)))
      return { enum: real.flatMap((b) => b.enum) };
    return x;
  };
  for (const part of String(path)
    .replace(/\[[^\]]*\]/g, '.[]')
    .split('.')
    .filter(Boolean)) {
    node = deref(node);
    if (!node) return null;
    if (part === '[]') node = node.items;
    else if (node.properties?.[part]) node = node.properties[part];
    else {
      const root = Object.values(node.properties ?? {}).map(deref);
      node = root.find((r) => r?.properties?.[part])?.properties?.[part];
      if (!node) return null;
    }
  }
  return deref(node) ?? null;
}

// ---- Submissions ------------------------------------------------------------------

const SUBS = '/insurance/underwriting/submissions';
const subPath = (id) => `${SUBS}/${encodeURIComponent(id)}`;

/** Keeps a submission read fresh everywhere it shows. */
export function keep(sub) {
  S.details.set(sub.id, sub);
  if (S.subs) {
    const i = S.subs.findIndex((x) => x.id === sub.id);
    if (i >= 0) S.subs[i] = sub;
    else if (sub.programId === S.programId) S.subs.unshift(sub);
  }
  bump();
  return sub;
}

export async function loadDesk(force = false) {
  const programId = S.programId;
  if (!programId) return;
  if (!force && S.subs && Date.now() - S.loadedAt < 60_000) return;
  const subs = await all(SUBS, 'submissions', { programId });
  // The person chose another program while this one loaded: its list is no longer wanted.
  if (S.programId !== programId) return;
  S.subs = subs;
  S.loadedAt = Date.now();
  bump();
}

export async function loadSubmission(id) {
  return keep(await api('GET', subPath(id)));
}

export async function loadDocuments(id) {
  return all(`${subPath(id)}/documents`, 'documents', {}, 100);
}

export async function loadExtraction(sub) {
  if (!sub.latestExtraction) return null;
  return api(
    'GET',
    `${subPath(sub.id)}/extractions/${encodeURIComponent(sub.latestExtraction.id)}`,
  );
}

/** The program and id of a submission's log, from its href. */
function logOf(sub) {
  const m = /\/rsl\/([^/]+)\/logs\/([^/?#]+)/.exec(sub.log?.href ?? '');
  return m ? { programId: m[1], logId: m[2] } : null;
}

/** Every entry in the submission's log, oldest first. */
export async function loadLog(sub) {
  const log = logOf(sub);
  if (!log) return [];
  const out = [];
  let after = 0;
  for (;;) {
    const page = await api('GET', `/rsl/${log.programId}/logs/${log.logId}/entries`, {
      query: { after, limit: 1000 },
    });
    out.push(...page.entries);
    if (!page.entries.length || page.entries.at(-1).seq >= page.head) return out;
    after = page.entries.at(-1).seq;
  }
}

/** The log entry a decision rests on: refused as a conflict if a value changed since. */
const basedOn = (sub) => sub.rating?.seq ?? sub.log?.seq ?? 0;

async function decided(sub, promise) {
  try {
    const res = await promise;
    return res?.id === sub.id ? keep(res) : loadSubmission(sub.id);
  } catch (error) {
    if (error.status === 409 && error.code !== 'idempotency_conflict')
      await loadSubmission(sub.id).catch(() => null);
    throw error;
  }
}

export function createSubmission(body) {
  const key = crypto.randomUUID();
  return write(SUBS, body, key).then(keep);
}

export const setValues = (sub, values) =>
  decided(sub, write(`${subPath(sub.id)}/values`, { values }));

export const acceptProposals = (sub, paths) =>
  decided(
    sub,
    write(
      `${subPath(sub.id)}/extractions/${encodeURIComponent(sub.latestExtraction.id)}/accept`,
      paths === 'all' ? { all: true } : { paths },
    ),
  );

export const dismissProposals = (sub, paths, note) =>
  decided(
    sub,
    write(`${subPath(sub.id)}/extractions/${encodeURIComponent(sub.latestExtraction.id)}/dismiss`, {
      paths,
      ...(note ? { note } : {}),
    }),
  );

export const extract = (sub) => decided(sub, write(`${subPath(sub.id)}/extractions`, {}));

export const quote = (sub, because) =>
  decided(
    sub,
    write(`${subPath(sub.id)}/quotes`, { basedOn: basedOn(sub), ...(because ? { because } : {}) }),
  );

export const bind = (sub, name, because) =>
  decided(
    sub,
    write(`${subPath(sub.id)}/bind`, {
      basedOn: basedOn(sub),
      quote: name,
      ...(because ? { because } : {}),
    }),
  );

export const decline = (sub, because, reason) =>
  decided(
    sub,
    write(`${subPath(sub.id)}/decline`, {
      basedOn: basedOn(sub),
      because,
      ...(reason ? { reason } : {}),
    }),
  );

/** A sign-off on a referral: Approved or Declined, with why, written in the submission's log. */
export async function signOff(sub, referral, value, because, reason) {
  const log = logOf(sub);
  if (!log) throw new Error('This submission has no log yet');
  await decided(
    sub,
    write(`/rsl/${log.programId}/logs/${log.logId}/commands`, {
      basedOn: sub.log.seq,
      commands: [
        {
          kind: 'answer',
          question: referral,
          value,
          because,
          ...(reason ? { reason } : {}),
        },
      ],
    }),
  );
  return loadSubmission(sub.id);
}

/** Uploads a file to the submission: a signed upload URL, the bytes, then the confirmation. */
export async function upload(sub, file) {
  const ticket = await api('POST', `${subPath(sub.id)}/uploads`, {
    body: {
      fileName: file.name,
      sizeBytes: file.size,
      ...(file.type ? { mimeType: file.type } : {}),
    },
  });
  if (!ticket.uploadUrl.startsWith('demo:')) {
    const put = await fetch(ticket.uploadUrl, {
      method: ticket.method ?? 'PUT',
      headers: ticket.headers ?? {},
      body: file,
    });
    if (!put.ok) throw new Error(`${file.name} did not upload (${put.status})`);
  }
  return api('POST', `${subPath(sub.id)}/uploads/complete`, {
    body: { uploadToken: ticket.uploadToken },
  });
}

export const referralCount = () => (S.subs ?? []).reduce((n, sub) => n + signoffsOf(sub).length, 0);

export const ready = () => Boolean(S.programId);

export async function start() {
  await loadPrograms();
  if (S.programId) await loadProgram();
  bump();
}

// ---- Values, read for people ------------------------------------------------------

/** A number the program computed, wherever it is written as one. */
export function amount(value) {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'amount' in value) return amount(value.amount);
  const n = Number(String(value ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function money(value) {
  const n = amount(value);
  if (n === null || value === null || value === undefined || value === '') return null;
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: CUSTOMER.currency,
    maximumFractionDigits: 0,
  });
}

/** What a quote was offered at. */
export const quotePrice = (q) => q?.outcomes?.[CUSTOMER.priceOutcome] ?? null;

/** The price the desk shows for a submission: its rating's, else its standing quote's. */
export function priceOf(sub) {
  const key = CUSTOMER.priceOutcome;
  const rated = sub?.rating?.outcomes?.[key];
  if (rated !== undefined && rated !== null) return rated;
  return quotePrice(standingQuote(sub));
}

/** A value as an underwriter writes it. */
export function show(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (Array.isArray(value)) return value.map(show).join(', ');
  if (typeof value === 'object') {
    if ('amount' in value) return money(value) ?? String(value.amount);
    return Object.entries(value)
      .map(([k, v]) => `${pathLabel(k)}: ${show(v)}`)
      .join(' · ');
  }
  const t = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return fmtDate(t);
  return t;
}

/** An outcome's value: money where it is a price, else as written. */
export function showOutcome(name, value) {
  // A factor, modifier, share or rate is a plain number even when its name says "limit".
  if (/factor|modifier|share|rate|ratio|percent|count/i.test(name)) return show(value);
  return /premium|price|fee|tax|surcharge|amount|limit/i.test(name)
    ? (money(value) ?? show(value))
    : show(value);
}

export { outcomeLabel, pathLabel, roleLabel };

/** Turns what a person typed into the value an input takes, by its schema. */
export function coerce(raw, schema) {
  const type = Array.isArray(schema?.type) ? schema.type.find((t) => t !== 'null') : schema?.type;
  if (raw === '' || raw === null || raw === undefined) return null;
  if (type === 'boolean') return raw === true || raw === 'true' || raw === 'yes';
  if (type === 'integer') return Number.parseInt(raw, 10);
  if (type === 'number') return Number(raw);
  if (typeof raw === 'string' && (type === 'array' || type === 'object'))
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  return raw;
}

// ---- Formatting -------------------------------------------------------------------

export const initials = (name) =>
  String(name ?? '')
    .replace(/^(the)\s+/i, '')
    .replace(/['’]s\b/gi, '')
    .split(/[\s-]+/)
    .filter((w) => /^[a-z0-9]/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

export function fmtDate(value) {
  if (!value) return '';
  const d = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function fmtTime(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
}

export function ago(value) {
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)}d ago`;
  return fmtDate(value);
}

export { pool };
