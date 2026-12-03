#!/usr/bin/env node
// Build this app from the commit you pushed and deploy it on Effective.
//
//   node apps/<app ID>/deploy.mjs                     deploy main live
//   node apps/<app ID>/deploy.mjs --preview <branch>  deploy a pushed branch as a preview
//   options: --message "<note kept with the deployment>"
//
// Run it from your app's checkout after you commit and push: it deploys HEAD, which must be the
// commit on the remote branch. A preview leaves the live app as it is.
//
// It signs in with EFFECTIVE_API_KEY, a key that can publish this app, at EFFECTIVE_API_URL
// (default https://effectiveai.app). Without them it uses the Effective CLI's current profile in
// ~/.effective/config.json. The key goes only to that API and its Git server, never to the
// upload URL. Needs Node.js 20 or later, Git and pnpm 9.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));
const APP_ID = path.basename(appRoot);
const ATTEMPTS = 4;

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function options(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--preview' || arg === '--message') {
      if (!argv[i + 1] || argv[i + 1].startsWith('--')) fail(`${arg} needs a value.`);
      out[arg.slice(2)] = argv[++i];
    } else if (arg === '--help' || arg === '-h') {
      console.log('node apps/<app ID>/deploy.mjs [--preview <branch>] [--message "<note>"]');
      process.exit(0);
    } else fail(`Unknown option ${arg}. Run with --help.`);
  }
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
  if (!key) fail('Set EFFECTIVE_API_KEY to an Effective API key that can publish this app.');
  base = (base ?? 'https://effectiveai.app').replace(/\/+$/, '').replace(/\/api\/v2$/, '');
  return { base, key };
}

const { base, key } = credentials();

async function api(method, route, body, headers = {}) {
  const res = await fetch(`${base}/api/v2${route}`, {
    method,
    headers: {
      authorization: `Bearer ${key}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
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
    error.code = json?.error?.code ?? json?.code;
    throw error;
  }
  return json;
}

/** Git with the key as the password, passed in the environment rather than on the command line. */
function git(args, { quiet = false } = {}) {
  const result = spawnSync('git', args, {
    cwd: appRoot,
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const opts = options(process.argv.slice(2));
  const app = await api('GET', `/apps/apps/${APP_ID}`).catch((error) =>
    fail(
      error.status === 404
        ? `There is no app ${APP_ID} on your workspace, or your key cannot see it. Its ID must be this folder's name.`
        : error.message
    )
  );
  const branch = opts.preview ?? app.source?.defaultBranch ?? 'main';

  // What deploys is the pushed commit: Effective checks the bundle against the source it holds.
  const head = git(['rev-parse', 'HEAD']);
  if (git(['fetch', '--quiet', 'origin', branch], { quiet: true }) === null)
    fail(`The branch ${branch} is not on your app's Git server. Push it first: git push origin HEAD:${branch}`);
  const remote = git(['rev-parse', 'FETCH_HEAD']);
  if (remote !== head)
    fail(`HEAD (${head.slice(0, 12)}) is not the pushed ${branch} (${remote.slice(0, 12)}). Commit and push, then deploy.`);

  console.log(`Building ${APP_ID} at ${head.slice(0, 12)}…`);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), `${APP_ID}-`)), 'release.json');
  const build = spawnSync(process.execPath, [path.join(appRoot, 'build-release.mjs'), '--out', out], {
    cwd: appRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 20 * 1024 * 1024,
  });
  if (build.status !== 0) fail(`The build failed.\n${build.stdout ?? ''}`);
  const release = JSON.parse(build.stdout.trim().split('\n').pop());

  console.log(`Uploading the bundle (${Math.round(release.bundleSizeBytes / 1024)} KB)…`);
  const upload = await api('POST', '/apps/release-uploads', {
    appId: APP_ID,
    sourceSha: release.sourceSha,
    bundleSha256: release.bundleSha256,
    bundleSizeBytes: release.bundleSizeBytes,
  });
  if (!upload.uploaded && upload.upload) {
    // The signed URL takes only the headers it names: never the Effective key.
    const put = await fetch(upload.upload.url, {
      method: upload.upload.method ?? 'PUT',
      headers: upload.upload.headers ?? {},
      body: fs.readFileSync(release.bundlePath),
    });
    if (!put.ok) fail(`The upload failed: ${put.status} ${(await put.text()).slice(0, 300)}`);
  }
  fs.rmSync(path.dirname(release.bundlePath), { recursive: true, force: true });

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const live = opts.preview ? null : (await api('GET', `/apps/apps/${APP_ID}`)).liveDeploymentId ?? null;
    const body = {
      appId: APP_ID,
      sourceSha: release.sourceSha,
      bundleSha256: release.bundleSha256,
      ...(opts.message ? { message: opts.message } : {}),
      ...(opts.preview
        ? { target: { environment: 'preview', branch: opts.preview } }
        : { expectedLiveDeploymentId: live }),
    };
    console.log(opts.preview ? `Deploying a preview of ${branch}…` : 'Deploying live…');
    let deployment = await api('POST', '/apps/deployments', body, { 'idempotency-key': randomUUID() }).catch(
      (error) =>
        fail(
          error.status === 409
            ? `${error.message}\nAnother deployment of ${APP_ID} is running or just changed the live one. Try again when it ends.`
            : error.message
        )
    );
    const started = Date.now();
    while (!['succeeded', 'failed', 'cancelled'].includes(deployment.status)) {
      if (Date.now() - started > 15 * 60 * 1000) fail(`Deployment ${deployment.id} is still ${deployment.status} after 15 minutes.`);
      await sleep(3000);
      deployment = await api('GET', `/apps/deployments/${deployment.id}`);
    }

    if (deployment.status === 'succeeded') {
      const now = await api('GET', `/apps/apps/${APP_ID}`);
      console.log(`\nDeployed ${APP_ID} at ${release.sourceSha.slice(0, 12)}.`);
      console.log(`Open it: ${(opts.preview ? deployment.previewUrl : now.url) ?? now.url ?? now.webUrl}`);
      for (const blocker of now.configurationBlockers ?? [])
        console.log(`Still to set up: ${blocker.message ?? blocker.code ?? JSON.stringify(blocker)}`);
      return;
    }

    const failed = (deployment.checks?.checks ?? []).filter((check) => !check.passed).map((check) => check.name);
    // A new bundle's assets can take a minute or two to reach the CDN; the same bundle then passes.
    if (failed.length === 1 && failed[0] === 'assets' && attempt < ATTEMPTS) {
      console.log('The assets check ran before the new files were served. Deploying again in 90 seconds…');
      await sleep(90000);
      continue;
    }
    const error = deployment.error?.message ?? deployment.error?.code ?? JSON.stringify(deployment.error ?? {});
    fail(`Deployment ${deployment.id} ${deployment.status}${failed.length ? ` (failed checks: ${failed.join(', ')})` : ''}: ${error}`);
  }
}

main().catch((error) => fail(error.message));
