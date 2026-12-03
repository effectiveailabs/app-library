// The local sample's stand-in for Effective's API v2: the same routes and shapes the
// desk calls, answered in the browser from made-up submissions on the fictional
// program in program.js. It keeps nothing: a reload starts the sample again. Used only
// by `pnpm demo` (VITE_DEMO), never in a published app.
import { CONTRACT, evaluate, PROGRAM_ID, RELEASE } from './program';

const DAY = 86_400_000;
const ago = (days, hours = 0) =>
  new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString();
const ahead = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const ME = { role: 'uw', id: 'demo-underwriter' };

const doc = (name, folder, kind = 'upload', size = 48_000) => ({
  id: `doc-${Math.random().toString(16).slice(2, 10)}`,
  name,
  mimeType: name.endsWith('.pdf') ? 'application/pdf' : 'text/plain',
  sizeBytes: size,
  versionId: null,
  sha256: null,
  folder: { key: folder.toLowerCase().replace(/\s+/g, '_'), label: folder },
  source: { kind },
});

const SAMPLES = [
  {
    title: 'Harborview Kitchen LLC',
    controlNumber: 'BRK-24-0187',
    sender: { name: 'Dana Ortiz', email: 'dana@fictional-broker.example' },
    receivedDays: 0.2,
    effective: 30,
    coverageAsked: 'General liability, $1M per occurrence',
    message: 'Renewal for a waterfront restaurant. Application and loss runs attached.',
    docs: [
      doc('ACORD 125 - Harborview Kitchen.pdf', 'Broker submission'),
      doc('Loss runs 2020-2024.pdf', 'Loss history'),
    ],
    // Read from the documents, not yet accepted: the desk shows them to accept.
    proposals: [
      ['state', 'MA', 'Mailing address: 14 Pier Road, Gloucester, MA'],
      ['annual_sales', 1850000, 'Total annual gross sales: $1,850,000'],
      ['seating_capacity', 120, 'Seating capacity: 120'],
      ['occurrence_limit', 1000000, 'Limits requested: $1,000,000 each occurrence'],
      ['cooking', 'heavy', 'Cooking: full kitchen with fryers and open flame'],
      ['years_in_business', 11, 'Years in business: 11'],
      ['prior_claims', 0, 'No general liability losses reported in the last five years'],
    ],
  },
  {
    title: 'Copper Kettle Bistro',
    controlNumber: 'BRK-24-0179',
    sender: { name: 'Sam Whitfield', email: 'sam@fictional-broker.example' },
    receivedDays: 2,
    effective: 21,
    values: { state: 'CO', annual_sales: 960000, seating_capacity: 60, occurrence_limit: 1000000 },
    open: [
      {
        key: 'document:loss_runs',
        label: 'Loss runs, 5 years',
        kind: 'document',
        neededFor: 'prior claims',
      },
    ],
    docs: [doc('Application - Copper Kettle.pdf', 'Broker submission')],
  },
  {
    title: 'Blue Heron Café',
    controlNumber: 'BRK-24-0171',
    sender: { name: 'Priya Natarajan', email: 'priya@fictional-broker.example' },
    receivedDays: 3,
    effective: 14,
    coverageAsked: 'General liability, $2M per occurrence',
    values: {
      state: 'WA',
      annual_sales: 3200000,
      seating_capacity: 180,
      occurrence_limit: 2000000,
      cooking: 'light',
      years_in_business: 6,
      prior_claims: 1,
      delivery: true,
    },
    docs: [
      doc('ACORD 125 - Blue Heron Cafe.pdf', 'Broker submission'),
      doc('Kitchen fire suppression report.pdf', 'Risk controls'),
    ],
  },
  {
    title: 'Maple Street Grill',
    controlNumber: 'BRK-24-0166',
    sender: { name: 'Dana Ortiz', email: 'dana@fictional-broker.example' },
    receivedDays: 4,
    effective: 10,
    values: {
      state: 'VT',
      annual_sales: 1240000,
      seating_capacity: 90,
      occurrence_limit: 1000000,
      cooking: 'heavy',
      years_in_business: 18,
      prior_claims: 0,
      delivery: false,
    },
    docs: [doc('Application - Maple Street Grill.pdf', 'Broker submission')],
  },
  {
    title: 'Grand Hall Banquets',
    controlNumber: 'BRK-24-0162',
    sender: { name: 'Leo Brandt', email: 'leo@fictional-broker.example' },
    receivedDays: 5,
    effective: 7,
    values: {
      state: 'FL',
      annual_sales: 2100000,
      seating_capacity: 420,
      occurrence_limit: 1000000,
      cooking: 'heavy',
      years_in_business: 3,
      prior_claims: 1,
      delivery: false,
    },
    docs: [doc('ACORD 125 - Grand Hall.pdf', 'Broker submission')],
  },
  {
    title: 'Riverside Pizza Co.',
    controlNumber: 'BRK-24-0158',
    sender: { name: 'Sam Whitfield', email: 'sam@fictional-broker.example' },
    receivedDays: 7,
    effective: 5,
    values: {
      state: 'IL',
      annual_sales: 1480000,
      seating_capacity: 70,
      occurrence_limit: 1000000,
      cooking: 'heavy',
      years_in_business: 9,
      prior_claims: 0,
      delivery: true,
    },
    quoted: true,
    docs: [
      doc('Application - Riverside.pdf', 'Broker submission'),
      doc('Quote Q1 - Riverside.pdf', 'Quotes', 'web', 9000),
    ],
  },
  {
    title: 'Lakeside Diner',
    controlNumber: 'BRK-24-0141',
    sender: { name: 'Priya Natarajan', email: 'priya@fictional-broker.example' },
    receivedDays: 12,
    effective: 2,
    values: {
      state: 'NY',
      annual_sales: 2650000,
      seating_capacity: 110,
      occurrence_limit: 1000000,
      cooking: 'light',
      years_in_business: 22,
      prior_claims: 0,
      delivery: false,
    },
    quoted: true,
    bound: true,
    docs: [doc('Application - Lakeside.pdf', 'Broker submission')],
  },
];

// ---- The sample's state -------------------------------------------------------------

const subs = new Map();
let counter = 0;

function entry(sub, kind, on, value, extra = {}) {
  sub.entries.push({
    seq: sub.entries.length + 1,
    at: new Date().toISOString(),
    by: ME,
    kind,
    on,
    value,
    ...extra,
  });
}

function make(sample) {
  const id = `demo-${String(++counter).padStart(4, '0')}`;
  const sub = {
    id,
    title: sample.title,
    controlNumber: sample.controlNumber ?? null,
    sender: sample.sender ?? null,
    businessType: sample.businessType ?? 'new',
    coverageAsked: sample.coverageAsked ?? null,
    message: sample.message ?? null,
    receivedAt: ago(sample.receivedDays ?? 0),
    createdAt: ago(sample.receivedDays ?? 0),
    requestedEffectiveDate: sample.effective !== undefined ? ahead(sample.effective) : null,
    neededBy: sample.effective !== undefined ? ahead(Math.max(1, sample.effective - 3)) : null,
    values: {},
    signoffs: {},
    quotes: [],
    final: null,
    entries: [],
    open: sample.open ?? [],
    docs: sample.docs ?? [],
    extraction: null,
  };
  if (sample.values) {
    entry(sub, 'open', 'submission', null);
    for (const [k, v] of Object.entries(sample.values)) {
      sub.values[k] = v;
      entry(sub, 'answer', k, v, {
        from: { document: sub.docs[0]?.name ?? 'application', pin: 'v1' },
      });
    }
  }
  if (sample.proposals || sample.values)
    sub.extraction = {
      id: `ext-${id}`,
      status: 'completed',
      createdAt: sub.receivedAt,
      finishedAt: sub.receivedAt,
      proposals: (sample.proposals ?? []).map(([path, value, quote]) => ({
        path,
        value,
        status: 'valid',
        from: { document: sub.docs[0]?.name ?? 'application', region: 'p1', quote },
      })),
      ruled: new Set(),
    };
  if (sample.quoted) offer(sub);
  if (sample.bound) {
    sub.final = 'bound';
    sub.quotes[0].accepted = true;
    sub.quotes[0].status = 'accepted';
    entry(sub, 'act', 'bind', sub.quotes[0].name);
  }
  subs.set(id, sub);
  return sub;
}

function offer(sub) {
  const ev = evaluate(sub.values, sub.signoffs);
  const name = `q${sub.quotes.length + 1}`;
  sub.quotes.push({
    name,
    outcomes: ev.outcomes,
    at: JSON.stringify(sub.values),
    accepted: false,
    status: 'ready',
  });
  entry(sub, 'act', 'quote', name);
  return name;
}

for (const sample of SAMPLES) make(sample);

// ---- A submission as the API answers it ---------------------------------------------

function view(sub) {
  const ev = evaluate(sub.values, sub.signoffs);
  const log = sub.entries.length
    ? {
        programId: PROGRAM_ID,
        seq: sub.entries.length,
        href: `/api/v2/rsl/${PROGRAM_ID}/logs/${sub.id}`,
      }
    : null;
  const pending = (sub.extraction?.proposals ?? []).filter(
    (p) => !sub.extraction.ruled.has(p.path),
  );
  const questions = log
    ? ev.questions.map((q) => ({
        ...q,
        proposed: pending
          .filter((p) => p.path === q.path)
          .map((p) => ({ value: p.value, status: 'proposed', quote: p.from.quote })),
      }))
    : [];
  const outstanding = [
    ...sub.open.map((o) => ({ awaiting: 'broker', severity: 'blocking', ...o })),
    ...(log
      ? ev.questions
          .filter((q) => q.kind === 'input' && !pending.some((p) => p.path === q.path))
          .map((q) => ({
            key: `input:${q.path}`,
            label: q.path.replace(/_/g, ' '),
            kind: 'input',
            awaiting: 'broker',
            severity: 'blocking',
          }))
      : []),
  ];
  const quotes = sub.quotes.map((q) => ({
    name: q.name,
    outcomes: q.outcomes,
    stands: q.at === JSON.stringify(sub.values),
    accepted: q.accepted,
    status: q.status,
  }));
  const standing = quotes.some((q) => q.stands && !q.accepted);
  let stage;
  if (sub.final) stage = sub.final;
  else if (!log) stage = pending.length ? 'needs_review' : 'received';
  else if (pending.length) stage = 'needs_review';
  else if (ev.status === 'ineligible') stage = 'ineligible';
  else if (outstanding.some((o) => o.awaiting === 'broker' && o.severity === 'blocking'))
    stage = 'needs_info';
  else if (ev.status === 'referred') stage = 'referred';
  else if (standing) stage = 'quoted';
  else if (ev.status === 'ready') stage = 'ready_to_quote';
  else stage = 'needs_info';
  const next = sub.final
    ? null
    : (outstanding[0]?.awaiting ?? (pending.length ? 'underwriter' : null));
  return {
    id: sub.id,
    controlNumber: sub.controlNumber,
    title: sub.title,
    status: sub.final ?? (stage === 'quoted' ? 'quoted' : 'in_review'),
    programId: PROGRAM_ID,
    releaseVersion: RELEASE,
    productId: null,
    agencyAccountId: null,
    sender: sub.sender,
    source: 'api',
    businessType: sub.businessType,
    requestedEffectiveDate: sub.requestedEffectiveDate,
    requestedExpirationDate: null,
    neededBy: sub.neededBy,
    coverageAsked: sub.coverageAsked,
    targetPremium: null,
    message: sub.message,
    receivedAt: sub.receivedAt,
    underwriterIds: [],
    createdAt: sub.createdAt,
    createdBy: { type: 'user', id: ME.id },
    latestExtraction: sub.extraction
      ? {
          id: sub.extraction.id,
          status: sub.extraction.status,
          createdAt: sub.extraction.createdAt,
          finishedAt: sub.extraction.finishedAt,
        }
      : null,
    outstanding,
    next,
    rating: log
      ? {
          status:
            sub.final === 'bound' ? 'accepted' : sub.final === 'declined' ? 'refused' : ev.status,
          outcomes: ev.outcomes,
          seq: log.seq,
        }
      : null,
    stage,
    quotes,
    declines: ev.declines,
    questions: sub.final ? [] : questions,
    log,
    nextUrl: null,
    webUrl: null,
  };
}

// ---- Routes -------------------------------------------------------------------------

class Refusal extends Error {
  constructor(status, code, error) {
    super(error);
    this.status = status;
    this.body = { error, code };
  }
}

const readiness = {
  programId: PROGRAM_ID,
  ready: true,
  releaseVersion: RELEASE,
  roles: ['uw', 'manager'],
  acts: Object.entries(CONTRACT.acts).map(([name, a]) => ({ name, kind: a.kind, role: a.role })),
  conditions: [
    ['underwriting_enabled', 'Underwriting is on for the workspace.'],
    ['program_quoted', 'The workspace quotes the program on its underwriting desk.'],
    ['release_ready', `A new submission is made on release ${RELEASE}.`],
    ['extraction_configured', 'The workspace has an extraction set up for the program.'],
    ['extraction_on_arrival', 'Documents start an extraction when they arrive.'],
    ['program_role', 'You hold uw and manager on the program.'],
    ['roles_held', 'Every role the program declares has a holder.'],
    ['rulings_by_key', 'A person signed in rules on proposals.'],
    ['quote_acts', 'The program declares bind (accept), decline (refuse), quote (offer).'],
  ].map(([name, detail]) => ({ name, met: true, detail })),
};

function get(path, query) {
  if (path === '/rsl')
    return {
      programs: [
        {
          id: PROGRAM_ID,
          component: 'guideline',
          latestReleaseVersion: RELEASE,
          bundleId: null,
          programFingerprint: null,
        },
      ],
      nextCursor: null,
    };
  if (path === `/insurance/underwriting/programs/${PROGRAM_ID}/readiness`) return readiness;
  if (path === `/rsl/${PROGRAM_ID}/roles`)
    return {
      release: RELEASE,
      roles: CONTRACT.roles.map((r) => ({
        name: r.name,
        actsFor: r.acts_for,
        holders: [{ type: 'user', id: ME.id }],
        everyProgramHolders: [],
      })),
    };
  if (path === `/rsl/${PROGRAM_ID}/contract`)
    return {
      programId: PROGRAM_ID,
      releaseVersion: RELEASE,
      component: 'guideline',
      contract: CONTRACT,
    };
  if (path === '/insurance/underwriting/submissions') {
    const list = [...subs.values()]
      .map(view)
      .filter((s) => !query.get('programId') || s.programId === query.get('programId'));
    return { submissions: list, nextCursor: null };
  }
  let m = /^\/insurance\/underwriting\/submissions\/([^/]+)(\/.*)?$/.exec(path);
  if (m) {
    const sub = subs.get(m[1]);
    if (!sub) throw new Refusal(404, 'not_found', 'Submission not found');
    if (!m[2]) return view(sub);
    if (m[2] === '/documents') return { documents: sub.docs, nextCursor: null };
    if (m[2].startsWith('/extractions/') && sub.extraction)
      return {
        id: sub.extraction.id,
        submissionId: sub.id,
        status: sub.extraction.status,
        result: {
          // As the API answers: a proposal accepted or dismissed reads `ruled`.
          proposals: sub.extraction.proposals.map((p) => ({
            ...p,
            status: sub.extraction.ruled.has(p.path) ? 'ruled' : p.status,
          })),
          conflicts: [],
        },
      };
  }
  m = /^\/rsl\/[^/]+\/logs\/([^/]+)\/entries$/.exec(path);
  if (m) {
    const sub = subs.get(m[1]);
    return { head: sub?.entries.length ?? 0, entries: sub?.entries ?? [] };
  }
  throw new Refusal(404, 'not_found', `The local sample has no ${path}`);
}

const uploads = new Map();

function post(path, body) {
  if (path === '/insurance/underwriting/submissions') {
    const sub = make({ title: body.insuredName || 'New submission', ...body, receivedDays: 0 });
    sub.controlNumber = body.controlNumber ?? null;
    sub.coverageAsked = body.coverageAsked ?? null;
    sub.message = body.message ?? null;
    sub.sender = body.sender ?? null;
    sub.businessType = body.businessType ?? 'new';
    sub.requestedEffectiveDate = body.requestedEffectiveDate ?? null;
    sub.neededBy = body.neededBy ?? null;
    return view(sub);
  }
  let m = /^\/rsl\/[^/]+\/logs\/([^/]+)\/commands$/.exec(path);
  if (m) {
    const sub = subs.get(m[1]);
    for (const c of body.commands ?? [])
      if (c.kind === 'answer') {
        sub.signoffs[c.question] = c.value;
        entry(sub, 'decide', c.question, c.value, {
          note: c.because,
          ...(c.reason ? { reason: c.reason } : {}),
        });
      }
    return { head: sub.entries.length, unchanged: [] };
  }
  m = /^\/insurance\/underwriting\/submissions\/([^/]+)\/(.+)$/.exec(path);
  const sub = m && subs.get(m[1]);
  if (!sub) throw new Refusal(404, 'not_found', 'Submission not found');
  const action = m[2];
  const open = () => sub.entries.length || entry(sub, 'open', 'submission', null);
  if (action === 'values') {
    open();
    for (const v of body.values ?? []) {
      if (v.value === null) delete sub.values[v.path];
      else sub.values[v.path] = v.value;
      entry(sub, 'answer', v.path, v.value, v.because ? { note: v.because } : {});
    }
    return view(sub);
  }
  if (/^extractions\/[^/]+\/accept$/.test(action)) {
    open();
    const all = body.all === true;
    for (const p of sub.extraction.proposals) {
      const named = (body.paths ?? []).find((x) => (typeof x === 'string' ? x : x.path) === p.path);
      // `all` takes every proposal not yet ruled on, as the API does.
      if ((!all && !named) || (all && sub.extraction.ruled.has(p.path))) continue;
      sub.values[p.path] = typeof named === 'object' ? named.value : p.value;
      sub.extraction.ruled.add(p.path);
      entry(sub, 'answer', p.path, sub.values[p.path], {
        from: { document: p.from.document, pin: 'v1' },
      });
    }
    return view(sub);
  }
  if (/^extractions\/[^/]+\/dismiss$/.test(action)) {
    for (const p of body.paths ?? []) sub.extraction.ruled.add(p);
    return view(sub);
  }
  if (action === 'extractions') {
    sub.extraction = {
      id: `ext-${sub.id}-${Date.now()}`,
      status: 'completed',
      createdAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      proposals: [],
      ruled: new Set(),
    };
    return { id: sub.extraction.id, status: 'completed' };
  }
  if (action === 'quotes') {
    if (evaluate(sub.values, sub.signoffs).status !== 'ready')
      throw new Refusal(
        422,
        'log_refused',
        'NOT_READY: an input is open or a rule holds the quote.',
      );
    offer(sub);
    return view(sub);
  }
  if (action === 'bind') {
    const q = sub.quotes.find((x) => x.name === body.quote);
    if (!q || q.at !== JSON.stringify(sub.values))
      throw new Refusal(422, 'log_refused', 'NO_OFFER: quote again, the values changed.');
    q.accepted = true;
    q.status = 'accepted';
    sub.final = 'bound';
    entry(sub, 'act', 'bind', q.name, body.because ? { note: body.because } : {});
    return view(sub);
  }
  if (action === 'decline') {
    open();
    sub.final = 'declined';
    entry(sub, 'act', 'decline', null, { note: body.because });
    return view(sub);
  }
  if (action === 'uploads') {
    const token = `demo-${Date.now()}`;
    uploads.set(token, body);
    return {
      uploadToken: token,
      fileName: body.fileName,
      uploadUrl: 'demo:upload',
      method: 'PUT',
      headers: {},
    };
  }
  if (action === 'uploads/complete') {
    const file = uploads.get(body.uploadToken);
    const added = doc(file.fileName, 'Broker submission', 'upload', file.sizeBytes);
    sub.docs.push(added);
    return added;
  }
  throw new Refusal(404, 'not_found', `The local sample has no ${path}`);
}

/** Answers the desk's calls as the app's /api surface would: `v2/...` reads and `desk/write`. */
export async function demoFetch(relative, init = {}) {
  await new Promise((r) => setTimeout(r, 120));
  const url = new URL(relative, 'http://demo/');
  try {
    let result;
    if (url.pathname === '/desk/write') {
      const { path, body } = JSON.parse(init.body);
      result = post(path.replace(/^\/api\/v2/, ''), body ?? {});
    } else {
      const path = url.pathname.replace(/^\/v2/, '');
      result =
        (init.method ?? 'GET') === 'GET'
          ? get(path, url.searchParams)
          : post(path, JSON.parse(init.body ?? '{}'));
    }
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    return new Response(JSON.stringify(error.body), {
      status: error.status,
      headers: { 'content-type': 'application/json' },
    });
  }
}
