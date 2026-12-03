// A made-up program for the local sample: Acme Restaurant GL. Every company,
// person, document and number in the sample is fictional. It stands in for a
// customer's RSL guideline program, with a few inputs, two referrals, one
// declining rule and a simple rating, so every screen of the desk has something
// to show. The real program's rules live in Effective, never in the app.

export const PROGRAM_ID = 'acme-restaurant-gl';

/** What customer.js holds for the sample's made-up customer. */
export const DEMO_CUSTOMER = {
  name: 'Acme Underwriting',
  tagline: 'Restaurant GL desk',
  line: 'restaurant general liability',
  programs: [{ id: PROGRAM_ID, name: 'Acme Restaurant GL' }],
  defaultProgramId: PROGRAM_ID,
  roleLabels: { uw: 'Underwriter', manager: 'Manager' },
  outcomeLabels: {
    base_premium: 'Base premium',
    cooking_factor: 'Cooking factor',
    limit_factor: 'Limit factor',
  },
  insuredPlaceholder: 'Harborview Kitchen LLC',
};

export const RELEASE = 3;

const STATES = ['CA', 'CO', 'FL', 'IL', 'MA', 'NY', 'TX', 'VT', 'WA'];

export const CONTRACT = {
  program: { root: 'Submission' },
  roles: [
    { name: 'uw', acts_for: [] },
    { name: 'manager', acts_for: ['uw'] },
  ],
  acts: {
    quote: { kind: 'offer', role: 'uw' },
    bind: { kind: 'accept', role: 'uw' },
    decline: { kind: 'refuse', role: 'uw' },
  },
  outcomes: ['premium', 'base_premium', 'cooking_factor', 'limit_factor'],
  referrals: [
    {
      name: 'high_limit',
      answers: ['Approved', 'Declined'],
      because: 'A $2M occurrence limit needs a manager’s sign-off.',
      reasons: ['within_guidelines', 'account_history'],
    },
    {
      name: 'prior_claims',
      answers: ['Approved', 'Declined'],
      because: 'Two or more general liability claims in five years need a manager’s sign-off.',
      reasons: ['claims_closed', 'controls_in_place'],
    },
  ],
  questions: {
    type: 'object',
    required: ['state', 'annual_sales', 'seating_capacity', 'occurrence_limit'],
    'x-order': [
      'state',
      'annual_sales',
      'seating_capacity',
      'occurrence_limit',
      'cooking',
      'years_in_business',
      'prior_claims',
      'delivery',
      'schedule_credit',
    ],
    properties: {
      state: { type: 'string', enum: STATES },
      annual_sales: { type: 'integer' },
      seating_capacity: { type: 'integer' },
      occurrence_limit: { type: 'integer', enum: [1000000, 2000000] },
      cooking: { type: 'string', enum: ['none', 'light', 'heavy'] },
      years_in_business: { type: 'integer' },
      prior_claims: { type: 'integer' },
      delivery: { anyOf: [{ type: 'boolean' }, { type: 'null' }] },
      schedule_credit: { type: 'number', 'x-rsl-role': 'uw' },
    },
  },
};

const REQUIRED = CONTRACT.questions.required;
const ASKED = ['cooking', 'years_in_business', 'prior_claims', 'delivery'];
const COOKING = { none: 0.85, light: 1, heavy: 1.25 };

/** What the program makes of a submission's values: its questions, rules and price. */
export function evaluate(values, signoffs) {
  const has = (k) => values[k] !== undefined && values[k] !== null;
  const missing = [...REQUIRED, ...ASKED].filter((k) => !has(k));
  const declines = [];
  if (has('seating_capacity') && values.seating_capacity > 300)
    declines.push({
      code: 'SEATS_OVER_300',
      message: 'More than 300 seats is outside appetite.',
      path: 'seating_capacity',
    });
  const raised = [];
  if (values.occurrence_limit === 2000000) raised.push('high_limit');
  if (has('prior_claims') && values.prior_claims >= 2) raised.push('prior_claims');
  for (const name of raised)
    if (signoffs[name] === 'Declined')
      declines.push({
        code: name.toUpperCase(),
        message: 'A manager declined the referral.',
        path: name,
      });
  const waiting = raised.filter((name) => !signoffs[name]);

  let outcomes = {};
  if (REQUIRED.every(has)) {
    const base = Math.max(1200, (values.annual_sales / 1000) * 3.2);
    const cooking = COOKING[values.cooking] ?? 1;
    const limit = values.occurrence_limit === 2000000 ? 1.35 : 1;
    const delivery = values.delivery ? 1.1 : 1;
    const credit = 1 - (values.schedule_credit ?? 0) / 100;
    outcomes = {
      premium: Math.round(base * cooking * limit * delivery * credit),
      base_premium: Math.round(base),
      cooking_factor: cooking,
      limit_factor: limit,
    };
  }
  const status = declines.length
    ? 'ineligible'
    : missing.length
      ? 'incomplete'
      : waiting.length
        ? 'referred'
        : 'ready';
  return {
    status,
    outcomes,
    declines,
    questions: [
      ...missing.map((path) => ({
        path,
        kind: 'input',
        role: CONTRACT.questions.properties[path]['x-rsl-role'] ?? null,
        choices: CONTRACT.questions.properties[path].enum ?? null,
        proposed: [],
      })),
      ...waiting.map((name) => ({
        path: name,
        kind: 'signoff',
        role: 'manager',
        because: CONTRACT.referrals.find((r) => r.name === name).because,
        proposed: [],
      })),
    ],
  };
}
