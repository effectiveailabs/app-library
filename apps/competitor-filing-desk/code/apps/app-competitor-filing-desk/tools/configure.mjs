// manifest.json is the one file that sets this app up for a customer: its title, description and
// icon, plus the `filingDesk` section (customer, tenant address, states, lanes, named competitors).
// desk/ holds the desk's operating package (procedure, tracking spec, editorial rules, evidence
// contract, roster SQL), written once with {{placeholders}} that manifest.json fills in.
//
//   node tools/configure.mjs           check manifest.json and rebuild the generated copies
//   node tools/configure.mjs --check   fail if a field is unfilled or a generated copy is stale
//
// The generated copies are never edited by hand: worker/app_config.py (the backend and its agent
// read the settings and the rendered package from it) and ui/src/lib/desk.generated.ts (the
// interface). demo/sample-manifest.json builds the sample desk's copies the same way. `vite build`
// (ui/vite.config.ts) and build-release.mjs refuse to go ahead until manifest.json is filled in and
// every copy is current.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAll, deployProblems } from './desk-config.mjs';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = buildAll(appRoot);
const errors = results.flatMap((r) => r.errors);
if (errors.length) {
  console.error(`The desk settings have ${errors.length} problem(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
const [main] = results;
const what = `${main.config.lanes.length} lane(s), ${main.config.competitors.length} named competitor(s)`;
if (process.argv.includes('--check')) {
  const problems = deployProblems(appRoot, results);
  if (problems.length) {
    console.error(`Not ready to deploy:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`${main.config.appId}: ${what}, ready`);
} else {
  for (const { outputs } of results) {
    for (const [file, text] of Object.entries(outputs)) fs.writeFileSync(path.join(appRoot, file), text);
  }
  console.log(`Rebuilt ${results.flatMap((r) => Object.keys(r.outputs)).join(', ')}: ${what}`);
  if (main.placeholders.length) console.warn(`Still to fill in: ${main.placeholders.join(', ')}`);
}
