// Who this desk is for. The desk works as it is: with these defaults it lists
// every guideline program the signed-in person can read, and shows roles and
// outcomes by their names in the program. Change this file only to name the desk,
// limit it to your programs or label their roles and outcomes; nothing else in
// the app names a customer, a program or its roles. What the desk asks, who may
// decide and what it prices all come from your own RSL program in Effective.

import { DEMO_CUSTOMER } from '@/demo/program';

export const CUSTOMER = {
  // The desk's name, top of the sidebar.
  name: 'Underwriting Desk',
  // Under the name. Null shows the chosen program's name.
  tagline: null,
  // The line of business in a sentence, such as 'restaurant general liability'. Null leaves it out.
  line: null,

  // The RSL programs this desk quotes: [{ id: 'acme-restaurant-gl', name: 'Restaurant GL' }].
  // The id is the program's id in Effective (/rsl). Empty lists every guideline
  // program the signed-in person can read.
  programs: [],
  // The program the desk starts on: its id. Null takes the first.
  defaultProgramId: null,

  // How the program's roles read on screen: { uw: 'Underwriter', sup: 'Supervisor' }.
  // A role not named here reads as its name, "program_owner" as "Program owner".
  roleLabels: {},
  // How the program's outcomes read: { premium: 'Premium', tria: 'TRIA' }.
  outcomeLabels: {},
  // The outcome the desk shows as each submission's price in lists and on quotes.
  priceOutcome: 'premium',
  // The currency prices are in, for formatting.
  currency: 'USD',

  // Placeholders.
  insuredPlaceholder: 'Named insured',
  controlNumberPlaceholder: 'Broker or intake reference',
};

// The local sample (`pnpm demo`) is set up for its made-up program.
if (import.meta.env.MODE === 'demo') Object.assign(CUSTOMER, DEMO_CUSTOMER);

const words = (name) =>
  String(name ?? '')
    .replace(/[_.-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

/** A program role as people read it: the configured label, else "program_owner" as "Program owner". */
export const roleLabel = (role) => (role ? (CUSTOMER.roleLabels[role] ?? words(role)) : 'Anyone');

/** A program outcome as people read it. */
export const outcomeLabel = (name) => CUSTOMER.outcomeLabels[name] ?? words(name);

/** An input path as people read it: "locations[id=\"l1\"].annual_sales" as "Annual sales (l1)". */
export function pathLabel(path) {
  const text = String(path ?? '');
  const keys = [...text.matchAll(/\[[^=\]]+=("?)([^\]"]+)\1\]/g)].map((m) => m[2]);
  const last = text
    .replace(/\[[^\]]*\]/g, '')
    .split('.')
    .pop();
  return `${words(last)}${keys.length ? ` (${keys.join(', ')})` : ''}`;
}
