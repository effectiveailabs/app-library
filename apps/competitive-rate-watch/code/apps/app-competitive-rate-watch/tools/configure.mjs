// manifest.json is the one file that sets this app up for a customer: its title, description,
// icon and email allowlist, plus the `rateWatch` section (organization, customer, competitors,
// line of business).
//
//   node tools/configure.mjs           check manifest.json and copy it into worker/app_config.py
//   node tools/configure.mjs --check   fail if a field is unfilled or worker/app_config.py is stale
//
// worker/app_config.py is a generated copy, never edited by hand: the backend receives only the
// worker's .py files and cannot read manifest.json. `vite build` (ui/vite.config.ts) and
// build-release.mjs refuse to go ahead until manifest.json is filled in and the copy is current.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deployProblems, readConfig, WORKER_COPY } from './rate-watch-config.mjs';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const result = readConfig(appRoot);
if (result.errors.length) {
  console.error(`manifest.json has ${result.errors.length} problem(s):\n  ${result.errors.join('\n  ')}`);
  process.exit(1);
}
const who = `${result.config.roster[0].name} vs ${result.config.roster.length - 1} competitor(s)`;
if (process.argv.includes('--check')) {
  const problems = deployProblems(appRoot, result);
  if (problems.length) {
    console.error(`manifest.json is not ready to deploy:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`${result.config.appId}: ${who}, ready`);
} else {
  fs.writeFileSync(path.join(appRoot, WORKER_COPY), result.python);
  console.log(`Copied manifest.json to ${WORKER_COPY}: ${who}`);
  if (result.placeholders.length) console.warn(`Still to fill in: ${result.placeholders.join(', ')}`);
}
