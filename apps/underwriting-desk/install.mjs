#!/usr/bin/env node
// Install the Underwriting Desk on your Effective workspace, or update it.
//
//   node app-library/apps/underwriting-desk/install.mjs [options]
//
//   --app-id <id>       the app's ID (default app-underwriting-desk); it becomes part of its address
//   --title "<title>"   its title in Effective and on the desk (default Underwriting Desk)
//   --dir <path>        where to keep your app's Git checkout (default ./<app ID>)
//   --preview <branch>  deploy that branch as a preview instead of making the desk live
//   --update            replace the desk's code with this copy, keeping your ui/src/customer.js
//
// It creates the app if your workspace has none with that ID, clones its source repository, puts
// the desk's code in it, commits and pushes, then builds and deploys it with the app's deploy.mjs.
// Run it again with --update to take a newer version of the desk. Your checkout is where you
// change the desk afterwards: edit, commit, push, then run node apps/<app ID>/deploy.mjs there.
//
// It signs in with EFFECTIVE_API_KEY, a key that can build and publish apps, at EFFECTIVE_API_URL
// (default https://effectiveai.app). Without them it uses the Effective CLI's current profile in
// ~/.effective/config.json. Needs Node.js 20 or later, Git and pnpm 9.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'code', 'apps', 'app-underwriting-desk');
const SKIP = new Set(['node_modules', 'dist', '__pycache__', '.vite']);
const DEFAULT_TITLE = 'Underwriting Desk';

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function options(argv) {
  const out = { appId: 'app-underwriting-desk', update: false };
  const named = { '--app-id': 'appId', '--title': 'title', '--dir': 'dir', '--preview': 'preview' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (named[arg]) {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) fail(`${arg} needs a value.`);
      out[named[arg]] = argv[++i];
    } else if (arg === '--update') out.update = true;
    else if (arg === '--help' || arg === '-h') {
      console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0].replace(/^#!.*\n/, '').replace(/^\/\/ ?/gm, ''));
      process.exit(0);
    } else fail(`Unknown option ${arg}. Run with --help.`);
  }
  if (!/^app-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(out.appId) || out.appId.length > 63)
    fail('--app-id is app- followed by lowercase letters, digits and hyphens, such as app-underwriting-desk.');
  if (out.title !== undefined && !/^\S+(?: \S+)*$/.test(out.title)) fail('--title is words separated by single spaces.');
  out.dir = path.resolve(out.dir ?? out.appId);
  return out;
}

/** The API's address and key: the environment's, else the Effective CLI's current profile. */
function credentials() {
  let base = process.env.EFFECTIVE_API_URL;
  let key = process.env.EFFECTIVE_API_KEY;
  if (!key) {
    try {
      const config = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.effective', 'config.json'), 'utf8'));
      const profile = config.profiles?.[process.env.EFFECTIVE_PROFILE ?? config.currentProfile];
      key = profile?.credential?.token;
      base ??= profile?.apiBaseUrl;
    } catch {}
  }
  if (!key) fail('Set EFFECTIVE_API_KEY to an Effective API key that can build and publish apps.');
  base = (base ?? 'https://effectiveai.app').replace(/\/+$/, '').replace(/\/api\/v2$/, '');
  return { base, key };
}

const opts = options(process.argv.slice(2));
const { base, key } = credentials();

async function api(method, route, body) {
  const res = await fetch(`${base}/api/v2${route}`, {
    method,
    headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  if (!res.ok) {
    const why = json?.error?.message ?? json?.message ?? json?.detail ?? text.slice(0, 500);
    const error = new Error(`${method} /api/v2${route} answered ${res.status}: ${why}`);
    error.status = res.status;
    throw error;
  }
  return json;
}

/** Git with the key as the password, passed in the environment rather than on the command line. */
function git(args, cwd, { quiet = false } = {}) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'http.extraHeader',
      GIT_CONFIG_VALUE_0: `Authorization: Basic ${Buffer.from(`x:${key}`).toString('base64')}`,
    },
  });
  if (result.status !== 0 && !quiet) fail(`git ${args.join(' ')} failed:\n${(result.stderr || result.stdout).trim()}`);
  return result.status === 0 ? result.stdout.trim() : null;
}

function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.endsWith('.tsbuildinfo')) continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) copy(source, target);
    else if (entry.isFile()) fs.copyFileSync(source, target);
  }
}

const quoted = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

async function main() {
  for (const [tool, hint] of [
    ['git', 'Install Git.'],
    ['pnpm', 'Install pnpm 9: corepack enable && corepack prepare pnpm@9 --activate'],
  ])
    if (spawnSync(tool, ['--version']).status !== 0) fail(`${tool} is not installed. ${hint}`);
  if (Number(process.versions.node.split('.')[0]) < 20) fail('The desk needs Node.js 20 or later.');

  // 1. The app: the workspace's, else a new one.
  let app = await api('GET', `/apps/apps/${opts.appId}`).catch((error) => {
    if (error.status !== 404) fail(error.message);
    return null;
  });
  if (!app) {
    console.log(`Creating the app ${opts.appId}…`);
    app = await api('POST', '/apps/apps', {
      id: opts.appId,
      shape: 'full',
      title: opts.title ?? DEFAULT_TITLE,
      description: JSON.parse(fs.readFileSync(path.join(SOURCE, 'manifest.json'), 'utf8')).description,
      iconEmoji: '📋',
    }).catch((error) =>
      fail(
        error.status === 409
          ? `${error.message}\nThe ID ${opts.appId} is taken, perhaps by an app you cannot see. Choose another with --app-id.`
          : error.message
      )
    );
  } else if (app.shape && app.shape !== 'full') fail(`${opts.appId} is a ${app.shape} app; the desk needs a full one. Choose another --app-id.`);
  if (!app.source?.gitUrl) fail(`Effective returned no source repository for ${opts.appId}.`);
  // The API can name its Git server over http; Git drops the key on the redirect to https.
  const gitUrl = base.startsWith('https://') ? app.source.gitUrl.replace(/^http:\/\//, 'https://') : app.source.gitUrl;
  const defaultBranch = app.source?.defaultBranch ?? 'main';
  const branch = opts.preview ?? defaultBranch;

  // 2. Your checkout of its source.
  if (!fs.existsSync(opts.dir)) {
    console.log(`Cloning its source into ${opts.dir}…`);
    git(['clone', '--quiet', gitUrl, opts.dir], process.cwd());
  } else {
    if (git(['remote', 'get-url', 'origin'], opts.dir, { quiet: true }) !== gitUrl)
      fail(`${opts.dir} is not a checkout of ${opts.appId}. Choose another --dir.`);
    if (git(['status', '--porcelain'], opts.dir)) fail(`${opts.dir} has uncommitted changes. Commit or discard them first.`);
  }
  const dir = opts.dir;
  git(['fetch', '--quiet', 'origin'], dir);
  const onRemote = git(['rev-parse', '--verify', '--quiet', `origin/${branch}`], dir, { quiet: true });
  if (git(['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], dir, { quiet: true })) {
    // Your branch: keep your commits, and take only what the server has that follows from them.
    git(['checkout', '--quiet', branch], dir);
    if (onRemote && git(['merge', '--ff-only', '--quiet', `origin/${branch}`], dir, { quiet: true }) === null)
      fail(`Your ${branch} and the one on your app's Git server have diverged. Merge them, then run this again.`);
  } else git(['checkout', '--quiet', '-b', branch, onRemote ? `origin/${branch}` : `origin/${defaultBranch}`], dir);

  // 3. The desk's code in apps/<app ID>/, replacing the starter Effective created.
  const target = path.join(dir, 'apps', opts.appId);
  const customerFile = path.join(target, 'ui', 'src', 'customer.js');
  const installed = fs.existsSync(customerFile);
  if (installed && !opts.update) {
    console.log(`The desk is already in ${path.relative(process.cwd(), target) || target}; deploying it as it is. Run with --update to take this version.`);
  } else {
    const keep = installed ? fs.readFileSync(customerFile, 'utf8') : null;
    fs.rmSync(target, { recursive: true, force: true });
    copy(SOURCE, target);
    const manifestFile = path.join(target, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    manifest.id = opts.appId;
    if (opts.title) manifest.title = opts.title;
    fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
    if (keep !== null) fs.writeFileSync(customerFile, keep);
    else if (opts.title)
      fs.writeFileSync(
        customerFile,
        fs.readFileSync(customerFile, 'utf8').replace(`name: ${quoted(DEFAULT_TITLE)},`, `name: ${quoted(opts.title)},`)
      );
  }

  // 4. Commit and push it.
  git(['add', '--all', path.join('apps', opts.appId)], dir);
  if (git(['diff', '--cached', '--quiet'], dir, { quiet: true }) === null) {
    if (!git(['config', 'user.email'], dir, { quiet: true }))
      fail(`Git needs your name and email to commit. Set them, then run this again:\n  git config --global user.name "Your Name"\n  git config --global user.email you@example.com`);
    git(['commit', '--quiet', '-m', installed ? 'Update the Underwriting Desk' : 'Install the Underwriting Desk'], dir);
  }
  console.log(`Pushing ${branch}…`);
  git(['push', '--quiet', 'origin', `HEAD:${branch}`], dir);

  // 5. Build and deploy it.
  const deploy = spawnSync(
    process.execPath,
    [path.join(target, 'deploy.mjs'), ...(opts.preview ? ['--preview', opts.preview] : []), '--message', installed ? 'Update the Underwriting Desk' : 'Install the Underwriting Desk'],
    { cwd: dir, stdio: 'inherit', env: { ...process.env, EFFECTIVE_API_URL: base, EFFECTIVE_API_KEY: key } }
  );
  if (deploy.status !== 0) process.exit(deploy.status ?? 1);

  console.log(`
Your checkout is ${dir}. To change the desk, edit apps/${opts.appId}/ui/src/customer.js there, then:
  git commit -am "Set up the desk" && git push origin HEAD:${branch}
  node apps/${opts.appId}/deploy.mjs${opts.preview ? ` --preview ${opts.preview}` : ''}
People need a role on the program to answer and decide; the desk's Program page shows what is missing.`);
}

main().catch((error) => fail(error.message));
