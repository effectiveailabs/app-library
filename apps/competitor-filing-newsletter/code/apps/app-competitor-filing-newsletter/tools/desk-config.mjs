// Reads and checks manifest.json, the one file that sets this app up for a customer, and builds the
// copies the app runs from:
//
//   worker/app_config.py           the backend's copy: the desk settings and the desk's operating
//                                  package (desk/, rendered with those settings) that the agent reads
//   ui/src/lib/desk.generated.ts   the interface's copy: title, lanes, states, links, carrier prefixes
//
// demo/sample-manifest.json builds the same two copies for the fictional sample desk that `pnpm demo`
// and the tests use (demo/sample_config.py and ui/src/lib/desk.sample.ts).
// Used by tools/configure.mjs and ui/vite.config.ts.
import fs from 'node:fs';
import path from 'node:path';

const PLACEHOLDER = 'REPLACE_ME';

export const TARGETS = [
  {
    manifest: 'manifest.json',
    python: 'worker/app_config.py',
    ts: 'ui/src/lib/desk.generated.ts',
    deploy: true,
  },
  {
    manifest: 'demo/sample-manifest.json',
    python: 'demo/sample_config.py',
    ts: 'ui/src/lib/desk.sample.ts',
    deploy: false,
  },
];

// Values that end up inside SERFF SQL must not carry quotes, backslashes or statement breaks.
const SQL_SAFE = /^[^';\\]*$/;
const MATCH = /^[A-Za-z0-9 &.,()/-]{2,60}$/;
const KEYWORD = /^[A-Za-z0-9 %&/_-]{2,60}$/;
const TOI = /^\d{2}\.\d{1,4}$/;
const LANE_ID = /^[a-z][a-z0-9-]{1,30}$/;
const STATE = /^[A-Z]{2}$/;
const PREFIX = /^[A-Z]{4}$/;
const TENANT_URL = /^https:\/\/[a-z0-9.-]+$/;
const CATEGORIES = ['carrier', 'state', 'topic', 'cadence'];
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function prose(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')}${items.length > 2 ? ',' : ''} and ${items.at(-1)}`;
}

/** Check one manifest and build its settings. */
function checkManifest(manifest, appId, deploy) {
  const errors = [];
  const placeholders = [];
  const fail = (where, message) => errors.push(`${where}: ${message}`);

  function text(value, where, { min = 0, max = 200, pattern, optional = false } = {}) {
    if (value === undefined || value === null || value === '') {
      if (!optional && min > 0) fail(where, 'is required');
      return '';
    }
    if (typeof value !== 'string') {
      fail(where, 'must be text');
      return '';
    }
    const v = value.trim();
    if (v.includes(PLACEHOLDER)) placeholders.push(where);
    else if (v.length < min || v.length > max) fail(where, `must be ${min} to ${max} characters`);
    else if (pattern && !pattern.test(v)) fail(where, `has characters it may not use (${pattern})`);
    return v;
  }

  function list(value, where) {
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      fail(where, 'must be a list');
      return [];
    }
    return value;
  }

  // Only the deployed manifest names the app; the sample desk works under whatever ID the copy has.
  if (deploy && manifest.id !== appId) fail('id', `must be the app folder's name, ${appId}`);
  const title = text(manifest.title, 'title', { min: 3, max: 60 });
  const description = text(manifest.description, 'description', { min: 10, max: 300 });
  const fd = manifest.newsletter && typeof manifest.newsletter === 'object' ? manifest.newsletter : {};
  if (!manifest.newsletter) fail('newsletter', 'is missing');

  const c = fd.customer && typeof fd.customer === 'object' ? fd.customer : {};
  const customer = {
    // How readers know the customer: "Why it matters for <name>:".
    name: text(c.name, 'newsletter.customer.name', { min: 2, max: 60 }),
    legalName: text(c.legalName, 'newsletter.customer.legalName', { min: 2, max: 120 }),
    // Part of the customer's SERFF company names; discovery drops companies whose name contains it.
    match: text(c.match, 'newsletter.customer.match', { min: 2, max: 60, pattern: MATCH }),
  };

  const tenantUrl = text(fd.tenantUrl, 'newsletter.tenantUrl', { min: 10, max: 120 });
  if (tenantUrl && !tenantUrl.includes(PLACEHOLDER) && !TENANT_URL.test(tenantUrl)) {
    fail('newsletter.tenantUrl', 'must look like https://acme.effectiveai.app, with no path or trailing /');
  }

  const states = list(fd.states, 'newsletter.states').map((s, i) =>
    text(s, `newsletter.states[${i}]`, { min: 2, max: 2, pattern: STATE }),
  );

  const lanes = list(fd.lanes, 'newsletter.lanes').map((lane, i) => {
    const at = `newsletter.lanes[${i}]`;
    if (!lane || typeof lane !== 'object') {
      fail(at, 'must be an object');
      return null;
    }
    const id = text(lane.id, `${at}.id`, { min: 2, max: 31 });
    if (id && !id.includes(PLACEHOLDER) && !LANE_ID.test(id)) {
      fail(`${at}.id`, 'use lower-case letters, numbers and -');
    }
    const toi = list(lane.toi, `${at}.toi`);
    if (!toi.length) fail(`${at}.toi`, 'list at least one SERFF type of insurance code, e.g. "17.0"');
    const keywords = list(lane.keywords, `${at}.keywords`);
    if (!keywords.length) fail(`${at}.keywords`, 'list at least one ILIKE pattern, e.g. "%liquor%"');
    const label = text(lane.label, `${at}.label`, { min: 2, max: 40 });
    return {
      id,
      label,
      // How sentences name the lane, e.g. "liquor and bars". Defaults to the label.
      prose: text(lane.prose, `${at}.prose`, { max: 80, optional: true }) || label,
      topic: text(lane.topic, `${at}.topic`, { min: 2, max: 200 }),
      toi: toi.map((t, j) => text(t, `${at}.toi[${j}]`, { min: 4, max: 7, pattern: TOI })),
      keywords: keywords.map((k, j) => text(k, `${at}.keywords[${j}]`, { min: 2, max: 60, pattern: KEYWORD })),
      competitors: list(lane.competitors, `${at}.competitors`).map((n, j) =>
        text(n, `${at}.competitors[${j}]`, { min: 2, max: 60 }),
      ),
      notes: text(lane.notes, `${at}.notes`, { max: 2000, optional: true }),
    };
  });
  if (!lanes.length) fail('newsletter.lanes', 'list at least one lane');
  const laneIds = lanes.filter(Boolean).map((l) => l.id);
  laneIds.forEach((id, i) => {
    if (id && laneIds.indexOf(id) !== i) fail('newsletter.lanes', `the lane id "${id}" is used twice`);
  });

  const competitors = list(fd.competitors, 'newsletter.competitors').map((entry, i) => {
    const at = `newsletter.competitors[${i}]`;
    if (!entry || typeof entry !== 'object') {
      fail(at, 'must be an object');
      return null;
    }
    return {
      name: text(entry.name, `${at}.name`, { min: 2, max: 60 }),
      prefixes: list(entry.prefixes, `${at}.prefixes`).map((p, j) =>
        text(p, `${at}.prefixes[${j}]`, { min: 4, max: 4, pattern: PREFIX }),
      ),
      // Shown beside the carrier's filings, e.g. "includes Keel programs".
      note: text(entry.note, `${at}.note`, { max: 80, optional: true }),
    };
  });
  const prefixes = competitors.filter(Boolean).flatMap((e) => e.prefixes);
  prefixes.forEach((p, i) => {
    if (p && prefixes.indexOf(p) !== i) fail('newsletter.competitors', `the prefix ${p} is listed twice`);
  });

  // Source labels that belong to one group in the Filings view's "New filings" filter,
  // e.g. { "Keel Mutual": "Bluestone/Keel" }.
  const sourceGroups = {};
  if (fd.sourceGroups !== undefined) {
    if (!fd.sourceGroups || typeof fd.sourceGroups !== 'object' || Array.isArray(fd.sourceGroups)) {
      fail('newsletter.sourceGroups', 'must be an object of source label -> group label');
    } else {
      for (const [label, group] of Object.entries(fd.sourceGroups)) {
        sourceGroups[label] = text(group, `newsletter.sourceGroups.${label}`, { min: 2, max: 60 });
      }
    }
  }

  const researchLinks = list(fd.researchLinks, 'newsletter.researchLinks').map((r, i) =>
    text(r, `newsletter.researchLinks[${i}]`, { min: 2, max: 400 }),
  );
  const tracking = list(fd.tracking, 'newsletter.tracking').map((row, i) => {
    const at = `newsletter.tracking[${i}]`;
    if (!row || typeof row !== 'object' || !CATEGORIES.includes(row.category)) {
      fail(at, `needs a category: ${CATEGORIES.join(', ')}`);
      return null;
    }
    return {
      category: row.category,
      value: text(row.value, `${at}.value`, { min: 2, max: 60 }),
      label: text(row.label, `${at}.label`, { min: 2, max: 200 }),
    };
  });

  for (const value of [customer.match, ...lanes.filter(Boolean).flatMap((l) => [...l.toi, ...l.keywords]), ...states]) {
    if (!SQL_SAFE.test(value)) fail('newsletter', `"${value}" has a quote, backslash or semicolon`);
  }

  const goodLanes = lanes.filter(Boolean);
  const cadence = text(fd.cadence, 'newsletter.cadence', { min: 2, max: 200 });
  const statesLabel = states.length ? states.join(', ') : 'All states';
  const geography = states.length ? prose(states) : 'every state';
  const count = NUMBERS[goodLanes.length] ?? String(goodLanes.length);
  const config = {
    appId,
    title,
    description,
    customer,
    tenantUrl,
    states,
    statesLabel,
    geography,
    audience: text(fd.audience, 'newsletter.audience', { min: 2, max: 200 }),
    cadence,
    lanes: goodLanes,
    competitors: competitors.filter(Boolean),
    sourceGroups,
    researchLinks,
    about:
      `A weekly look at competitor filings in ${count} specialty ${goodLanes.length === 1 ? 'line' : 'lines'}: ` +
      `${prose(goodLanes.map((l) => l.prose))}. ${statesLabel}. ` +
      'Filing activity and news from outside the filing system are shown separately.',
    // What the About page lists, as the original app's tracking_config table held it.
    tracking: [
      ...goodLanes.map((l) => ({ category: 'topic', value: l.id, label: l.topic })),
      { category: 'state', value: states.length ? 'STATES' : 'ALL-STATES', label: statesLabel },
      ...tracking.filter(Boolean),
      { category: 'cadence', value: 'cadence', label: cadence },
    ],
  };
  return { errors, placeholders, config };
}

// --- The desk's operating package (desk/) -------------------------------------------------------

function listFiles(dir, base = dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join('/')];
    })
    .sort();
}

function rosterSql(config) {
  const q = (v) => `'${v}'`;
  const channels = config.lanes.map((lane) => {
    const words = lane.keywords.map(q).join(', ');
    const states = config.states.length ? `\n    AND c.state IN (${config.states.map(q).join(', ')})` : '';
    return `  SELECT ${q(lane.id)} AS discovery_channel, c.*
  FROM weekly_candidates AS c
  WHERE c.business_type = 'Property & Casualty'
    AND c.company_name NOT ILIKE '%${config.customer.match}%'${states}
    AND c.toi_code_norm IN (${lane.toi.map(q).join(', ')})
    AND (
      c.insurance_product_name ILIKE ANY (ARRAY[${words}])
      OR c.filing_description ILIKE ANY (ARRAY[${words}])
    )`;
  });
  return `WITH issue_window AS (
  SELECT
    DATE '2026-09-28' AS start_date,
    DATE '2026-10-05' AS end_exclusive
),
weekly_candidates AS (
  SELECT
    f.*,
    o.id AS objection_record_id,
    o.objection_date,
    o.response_date,
    o.correspondence_type,
    o.objection_count,
    (f.submission_date >= w.start_date
      AND f.submission_date < w.end_exclusive) AS submission_candidate,
    (f.disposition_date >= w.start_date
      AND f.disposition_date < w.end_exclusive) AS disposition_candidate,
    (o.objection_date >= w.start_date
      AND o.objection_date < w.end_exclusive) AS objection_candidate,
    (o.response_date >= w.start_date
      AND o.response_date < w.end_exclusive) AS response_review_candidate
  FROM serff.filing_info_normalized AS f
  CROSS JOIN issue_window AS w
  LEFT JOIN public.serff_filing_objections AS o
    ON o.serff_tracking_number = f.serff_tracking_number
    AND (
      (o.objection_date >= w.start_date
        AND o.objection_date < w.end_exclusive)
      OR (o.response_date >= w.start_date
        AND o.response_date < w.end_exclusive)
    )
  WHERE
    (f.submission_date >= w.start_date
      AND f.submission_date < w.end_exclusive)
    OR (f.disposition_date >= w.start_date
      AND f.disposition_date < w.end_exclusive)
    OR (o.objection_date >= w.start_date
      AND o.objection_date < w.end_exclusive)
    OR (o.response_date >= w.start_date
      AND o.response_date < w.end_exclusive)
),
scoped AS (
${channels.join('\n\n  UNION ALL\n\n')}
)
SELECT *
FROM scoped
ORDER BY discovery_channel, serff_tracking_number, objection_date, response_date;`;
}

function docVariables(config) {
  const lanes = config.lanes;
  const table = (head, rows) => [head, head.replace(/[^|]+/g, '---'), ...rows].join('\n');
  return {
    title: config.title,
    customer: config.customer.name,
    customerLegalName: config.customer.legalName,
    customerMatch: config.customer.match,
    tenantUrl: config.tenantUrl,
    audience: config.audience,
    cadence: config.cadence,
    geography: config.geography,
    laneCount: `${NUMBERS[lanes.length] ?? lanes.length} ${lanes.length === 1 ? 'lane' : 'lanes'}`,
    lanesInline: JSON.stringify(lanes.map((l) => l.id)),
    laneIds: prose(lanes.map((l) => `\`${l.id}\``)),
    laneLabels: prose(lanes.map((l) => l.prose)),
    laneTopics: lanes.map((l) => `- ${l.label}: ${l.topic}.`).join('\n'),
    laneLinks: lanes.map((l) => `- [${l.label} lane](lanes/${l.id}.md)`).join('\n'),
    laneSpecLinks: prose(lanes.map((l) => `[${l.prose}](../newsletter/lanes/${l.id}.md)`)),
    laneCompetitorTable: table(
      '| Lane | Named competitors |',
      lanes.map((l) => `| ${l.label} | ${l.competitors.join(', ') || 'None named'} |`),
    ),
    prefixTable: table(
      '| Carrier | Prefixes |',
      config.competitors.map((c) => `| ${c.name} | ${c.prefixes.join(', ') || 'None observed'} |`),
    ),
    toiList: [...new Set(lanes.flatMap((l) => l.toi))].join(', '),
    rosterSql: rosterSql(config),
    researchLinks: config.researchLinks.length ? config.researchLinks.map((r) => `- ${r}`).join('\n') : '- None yet.',
  };
}

function render(text, vars, where, errors) {
  return text.replace(/\{\{([A-Za-z.]+)\}\}/g, (all, name) => {
    if (!(name in vars)) {
      errors.push(`${where}: unknown {{${name}}}`);
      return all;
    }
    return vars[name];
  });
}

/** desk/ rendered with the desk's settings: path -> Markdown. The lane template becomes one file per lane. */
function renderDocs(appRoot, config, errors) {
  const root = path.join(appRoot, 'desk');
  const vars = docVariables(config);
  const docs = {};
  for (const file of listFiles(root)) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    if (file === 'newsletter/lanes/LANE.md') {
      for (const lane of config.lanes) {
        const laneVars = {
          ...vars,
          'lane.id': lane.id,
          'lane.label': lane.label,
          'lane.topic': lane.topic,
          'lane.competitors': prose(lane.competitors) || 'none named',
          'lane.notes': lane.notes || '',
        };
        docs[`newsletter/lanes/${lane.id}.md`] = render(source, laneVars, `desk/${file}`, errors).replace(/\n{3,}/g, '\n\n');
      }
    } else {
      docs[file] = render(source, vars, `desk/${file}`, errors);
    }
  }
  return docs;
}

// --- Generated copies ---------------------------------------------------------------------------

function pythonCopy(config, docs, source) {
  // A JSON string literal is also a valid Python string literal.
  return `"""Generated by tools/configure.mjs from ${source} and desk/. Do not edit: change those."""
import json

CONFIG = json.loads(${JSON.stringify(JSON.stringify(config, null, 1))})

# The desk's operating package (desk/, rendered with the settings above): path -> Markdown.
DOCS = json.loads(${JSON.stringify(JSON.stringify(docs))})
`;
}

function tsCopy(config, source) {
  const carriers = {};
  for (const c of config.competitors) {
    for (const p of c.prefixes) carriers[p] = c.note ? { carrier: c.name, note: c.note } : { carrier: c.name };
  }
  const desk = {
    title: config.title,
    scope: config.lanes.map((l) => l.label).join(' · '),
    about: config.about,
    tenantUrl: config.tenantUrl,
    statesLabel: config.statesLabel,
    lanes: config.lanes.map((l) => ({ id: l.id, label: l.label })),
    carriers,
    sourceGroups: config.sourceGroups,
  };
  return `// Generated by tools/configure.mjs from ${source}. Do not edit: change ${source}.
import type { DeskSettings } from './deskSettings';

export const DESK: DeskSettings = ${JSON.stringify(desk, null, 2)};
`;
}

/** Check a target's manifest and build its copies. */
export function buildTarget(appRoot, target) {
  let manifest;
  try {
    manifest = readJson(path.join(appRoot, target.manifest));
  } catch (error) {
    return { errors: [`${target.manifest}: ${error.message}`], placeholders: [], outputs: {} };
  }
  const { errors, placeholders, config } = checkManifest(manifest, path.basename(appRoot), target.deploy);
  const docs = renderDocs(appRoot, config, errors);
  return {
    errors: errors.map((e) => `${target.manifest} ${e}`),
    placeholders,
    config,
    outputs: {
      [target.python]: pythonCopy(config, docs, target.manifest),
      [target.ts]: tsCopy(config, target.manifest),
    },
  };
}

/** Generated files that differ from what the manifests and desk/ build now. */
export function staleOutputs(appRoot, outputs) {
  return Object.entries(outputs)
    .filter(([file, text]) => {
      const full = path.join(appRoot, file);
      return !fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text;
    })
    .map(([file]) => file);
}

/** Build every target. */
export function buildAll(appRoot) {
  return TARGETS.map((target) => ({ target, ...buildTarget(appRoot, target) }));
}

/** Problems that block a deploy: errors, unfilled fields in manifest.json, stale copies. */
export function deployProblems(appRoot, results) {
  const problems = [];
  for (const { target, errors, placeholders, outputs } of results) {
    problems.push(...errors);
    if (target.deploy && placeholders.length) {
      problems.push(`${target.manifest} still has ${PLACEHOLDER}: ${placeholders.join(', ')}`);
    }
    for (const file of staleOutputs(appRoot, outputs)) {
      problems.push(`${file} is stale: run node tools/configure.mjs`);
    }
  }
  return problems;
}
