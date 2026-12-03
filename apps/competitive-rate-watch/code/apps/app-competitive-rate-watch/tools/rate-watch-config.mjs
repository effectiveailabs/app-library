// Reads and checks manifest.json, the one file that sets this app up for a customer, and builds the
// backend's copy of it (worker/app_config.py). Used by tools/configure.mjs and ui/vite.config.ts.
import fs from 'node:fs';
import path from 'node:path';

const PLACEHOLDER = 'REPLACE_ME';
export const WORKER_COPY = 'worker/app_config.py';

// Values that end up inside SERFF SQL must not carry quotes or statement breaks.
const SQL_SAFE = /^[^';\\]*$/;
const COMPANY = /^[A-Z0-9 &.,'()/-]{2,80}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Read and check manifest.json. Returns the worker's config, its Python text and any problems. */
export function readConfig(appRoot) {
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

  function regex(value, where) {
    const v = text(value, where, { max: 200, pattern: SQL_SAFE, optional: true });
    if (v && !v.includes(PLACEHOLDER)) {
      try {
        new RegExp(v, 'i');
      } catch (error) {
        fail(where, `is not a valid pattern: ${error.message}`);
      }
    }
    return v;
  }

  function brand(entry, where) {
    if (!entry || typeof entry !== 'object') {
      fail(where, 'must be an object');
      return null;
    }
    const name = text(entry.name, `${where}.name`, { min: 2, max: 40 });
    const companies = Array.isArray(entry.companies) ? entry.companies : [];
    if (!companies.length) fail(`${where}.companies`, 'needs at least one filing company name');
    const upper = companies.map((c, i) => {
      const at = `${where}.companies[${i}]`;
      const v = text(c, at, { min: 2, max: 80 }).toUpperCase();
      if (v && !v.includes(PLACEHOLDER) && !COMPANY.test(v)) fail(at, "use letters, numbers and & . , ' ( ) / - only");
      return v;
    });
    const groups = Array.isArray(entry.groups) ? entry.groups : [];
    for (const g of groups) {
      if (!Number.isInteger(g) || g <= 0 || g >= 100000) fail(`${where}.groups`, `${g} is not an NAIC group code`);
    }
    const out = { name, companies: upper, groups: [...new Set(groups)].sort((a, b) => a - b) };
    const product = text(entry.product, `${where}.product`, { max: 60, pattern: SQL_SAFE, optional: true });
    if (product) out.product = product.toUpperCase();
    const program = text(entry.program, `${where}.program`, { max: 80, optional: true });
    if (program) out.program = program;
    return out;
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(appRoot, 'manifest.json'), 'utf8'));
  } catch (error) {
    return { errors: [`manifest.json: ${error.message}`], placeholders, config: null, python: '' };
  }

  const appId = path.basename(appRoot);
  if (manifest.id !== appId) fail('id', `must be the app folder's name, ${appId}`);

  const title = text(manifest.title, 'title', { min: 3, max: 60 });
  text(manifest.description, 'description', { min: 10, max: 300 });
  const rw = manifest.rateWatch && typeof manifest.rateWatch === 'object' ? manifest.rateWatch : {};
  if (!manifest.rateWatch) fail('rateWatch', 'is missing');
  const org = text(rw.org, 'rateWatch.org', { min: 2, max: 60, pattern: /^[a-z0-9-]+$/ });

  const customer = brand(rw.customer, 'rateWatch.customer');
  const competitors = (Array.isArray(rw.competitors) ? rw.competitors : []).map((c, i) =>
    brand(c, `rateWatch.competitors[${i}]`),
  );
  if (!competitors.length) fail('rateWatch.competitors', 'list at least one competitor');
  const roster = [customer, ...competitors].filter(Boolean);
  const names = roster.map((r) => r.name.toLowerCase());
  for (const [i, n] of names.entries()) {
    if (n && !roster[i].name.includes(PLACEHOLDER) && names.indexOf(n) !== i) {
      fail('rateWatch.competitors', `the name "${roster[i].name}" is used twice`);
    }
  }
  for (const [i, r] of roster.entries()) {
    // Without a group code a company is found only through the Florida source.
    if (!r.groups.length && !rw.market?.florida) {
      placeholders.push(i ? `rateWatch.competitors[${i - 1}].groups` : 'rateWatch.customer.groups');
    }
  }

  const m = rw.market && typeof rw.market === 'object' ? rw.market : {};
  const since = text(m.since, 'rateWatch.market.since', { min: 10, max: 10, pattern: /^\d{4}-\d\d-\d\d$/ });
  const trendsFrom = Number(m.trendsFrom ?? Number(since.slice(0, 4)) + 1);
  if (!Number.isInteger(trendsFrom) || trendsFrom < 2000 || trendsFrom > 2100) {
    fail('rateWatch.market.trendsFrom', 'must be a year');
  }
  const toi = Array.isArray(m.typeOfInsurance) ? m.typeOfInsurance : [];
  if (!toi.length) fail('rateWatch.market.typeOfInsurance', 'list at least one SERFF type of insurance, e.g. "04.0%"');
  const typeOfInsurance = toi.map((t, i) =>
    text(t, `rateWatch.market.typeOfInsurance[${i}]`, { min: 1, max: 80, pattern: /^[A-Za-z0-9 .%&/()_-]+$/ }),
  );
  let florida = null;
  if (m.florida) {
    const sub = regex(m.florida.subTypeOfInsurance, 'rateWatch.market.florida.subTypeOfInsurance');
    if (!sub) fail('rateWatch.market.florida.subTypeOfInsurance', 'is required when florida is set');
    florida = { subTypeOfInsurance: sub };
  }
  const market = {
    label: text(m.label, 'rateWatch.market.label', { max: 40, optional: true }),
    since,
    trendsFrom,
    typeOfInsurance,
    productInclude: regex(m.productInclude, 'rateWatch.market.productInclude'),
    productExclude: regex(m.productExclude, 'rateWatch.market.productExclude'),
    florida,
    searchHint: text(m.searchHint, 'rateWatch.market.searchHint', { max: 120, optional: true }) || 'filing companies',
    namePlaceholder:
      text(m.namePlaceholder, 'rateWatch.market.namePlaceholder', { max: 40, optional: true }) || 'Acme Mutual',
  };

  // The platform sends app email only to this list, so the app offers only these addresses.
  const listed = manifest.effectiveCapabilityBindings?.emailRecipients;
  const emailRecipients = [
    ...new Set(
      (Array.isArray(listed) ? listed : []).map((e, i) => {
        const at = `effectiveCapabilityBindings.emailRecipients[${i}]`;
        const v = text(e, at, { min: 3, max: 200 }).toLowerCase();
        if (v && !EMAIL.test(v)) fail(at, 'is not an email address');
        return v;
      }),
    ),
  ].sort();
  // Example address for the add-recipient box: the list's most common domain.
  const domains = {};
  for (const e of emailRecipients) domains[e.split('@')[1]] = (domains[e.split('@')[1]] ?? 0) + 1;
  const domain = Object.keys(domains).sort((x, y) => domains[y] - domains[x] || (x < y ? -1 : 1))[0];

  const config = {
    appId,
    title,
    tagline: text(rw.tagline, 'rateWatch.tagline', { max: 120, optional: true }),
    appUrl:
      text(rw.appUrl, 'rateWatch.appUrl', { max: 200, pattern: /^https:\/\//, optional: true }) ||
      `https://${org}--${appId}.hub.effectiveai.app`,
    filingUrl:
      text(rw.filingUrl, 'rateWatch.filingUrl', { max: 200, pattern: /^https:\/\/.*\{t\}/, optional: true }) ||
      `https://${org}.effectiveai.app/filing/{t}`,
    roster,
    market,
    emailRecipients,
    emailPlaceholder: domain ? `name@${domain}` : 'name@company.com',
  };

  // A JSON string literal is also a valid Python string literal.
  const python = `"""Generated by tools/configure.mjs from manifest.json. Do not edit: change manifest.json."""
import json

CONFIG = json.loads(${JSON.stringify(JSON.stringify(config, null, 1))})
`;
  return { errors, placeholders, config, python };
}

/** Whether worker/app_config.py is the current copy of manifest.json. */
export function workerCopyIsCurrent(appRoot, python) {
  const file = path.join(appRoot, WORKER_COPY);
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8') === python;
}

/** Problems that block a deploy: unfilled fields, no email recipients, a stale backend copy. */
export function deployProblems(appRoot, { placeholders, config, python }) {
  const problems = [];
  if (placeholders.length) problems.push(`still ${PLACEHOLDER}: ${placeholders.join(', ')}`);
  if (!config.emailRecipients.length) {
    problems.push('effectiveCapabilityBindings.emailRecipients is empty, so no one can get alert emails');
  }
  if (!workerCopyIsCurrent(appRoot, python)) problems.push(`${WORKER_COPY} is stale: run node tools/configure.mjs`);
  return problems;
}
