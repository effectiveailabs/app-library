#!/usr/bin/env node
// Build this app's release bundle (effective-app-release/v1) from the committed HEAD.
//
//   node build-release.mjs [--out <file>]
//
// Commit your changes first: the bundle is built from HEAD and refuses a dirty tree. For a
// `full` app it installs the UI's locked dependencies, runs its tests, type-checks and builds
// it. It prints the commit, the bundle's SHA-256 and its size as JSON; upload the file with
// createAppReleaseUpload, then deploy it with createAppDeployment. Needs Node 20 or later,
// plus pnpm for a `full` app.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));
// The app's ID is its folder's name, apps/<app ID>/, and manifest.json must say the same.
const APP_ID = path.basename(appRoot);
const uiRoot = path.join(appRoot, 'ui');
const distRoot = path.join(uiRoot, 'dist');

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function run(command, args, cwd, timeout = 300000, trim = true) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    timeout,
    maxBuffer: 20 * 1024 * 1024,
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = [result.stderr, result.stdout].filter(Boolean).join('\n').trim().slice(-8000);
    throw new Error(`${command} ${args.join(' ')} failed${detail ? `:\n${detail}` : ''}`);
  }
  return trim ? (result.stdout || '').trim() : result.stdout || '';
}

// Source files are read from HEAD, never the working tree: what deploys must be exactly what the
// commit holds, which is what the platform checks the bundle against.
let committed = new Set();
const notRegular = new Set();
function readCommitted(relative) {
  // Only regular files deploy: a symlink's or submodule's content is not what the app runs.
  if (notRegular.has(relative)) {
    throw new Error(`Symlinks and submodules cannot be deployed; commit ${relative} as a regular file`);
  }
  return run('git', ['cat-file', 'blob', `HEAD:./${relative}`], appRoot, 300000, false);
}

function readAppShape(appYaml) {
  // Only a top-level `shape` key counts. A present key with an empty or unknown value is an
  // error, never a silent fall back to full; flow-style documents are refused.
  const firstContent = appYaml
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find((entry) => entry !== '' && !entry.startsWith('#') && entry !== '---');
  if (firstContent !== undefined && (firstContent.startsWith('{') || firstContent.startsWith('['))) {
    throw new Error('app.yaml must use block-style mappings; flow-style documents are not supported');
  }
  const line = /^shape[ \t]*:(.*)$/m.exec(appYaml);
  if (!line) return 'full';
  const rawValue = line[1].replace(/\r$/, '');
  const quoted = /^[ \t]*(["'])(.*?)\1[ \t]*(?:#.*)?$/.exec(rawValue);
  const value = quoted ? quoted[2] : rawValue.replace(/(?:^|[ \t])#.*$/, '').trim();
  if (value === 'instructions' || value === 'service' || value === 'full') return value;
  const shown = value === '' ? 'an empty value' : `'${value}'`;
  throw new Error(`app.yaml shape must be instructions, service, or full (got ${shown})`);
}

function readSkillMetadata(skillPath, skillMarkdown) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(skillMarkdown);
  if (!match) throw new Error(`App skill is missing frontmatter: ${skillPath}`);
  const lines = match[1].split(/\r?\n/);
  const nameLine = lines.find((line) => /^name\s*:/.test(line));
  const descriptionIndex = lines.findIndex((line) => /^description\s*:/.test(line));
  const name =
    nameLine &&
    nameLine
      .replace(/^name\s*:\s*/, '')
      .trim()
      .replace(/^['"]|['"]$/g, '');
  let description =
    descriptionIndex < 0 ? '' : lines[descriptionIndex].replace(/^description\s*:\s*/, '').trim();
  if (description === '>' || description === '|') {
    const continuation = [];
    for (const line of lines.slice(descriptionIndex + 1)) {
      if (!/^\s+/.test(line)) break;
      continuation.push(line.trim());
    }
    description = continuation.join(' ');
  }
  description = description.replace(/^['"]|['"]$/g, '').trim();
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || !description) {
    throw new Error(`App skill is missing a valid name or description: ${skillPath}`);
  }
  return { name, description };
}

function readJson(relative, fallback) {
  return committed.has(relative) ? JSON.parse(readCommitted(relative)) : fallback;
}

const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function build() {
  committed = new Set();
  for (const entry of run('git', ['ls-tree', '-r', '-z', 'HEAD'], appRoot, 300000, false).split('\0')) {
    if (!entry) continue;
    const [mode] = entry.split(' ', 1);
    const file = entry.slice(entry.indexOf('\t') + 1);
    if (mode !== '100644' && mode !== '100755') notRegular.add(file);
    committed.add(file);
  }
  const outIndex = process.argv.indexOf('--out');
  const out = outIndex < 0 ? null : process.argv[outIndex + 1];
  if (outIndex >= 0 && !out) throw new Error('--out needs a file path');

  const shape = readAppShape(committed.has('app.yaml') ? readCommitted('app.yaml') : '');
  const buildsUi = shape === 'full';
  const deploysWorker = shape !== 'instructions';
  const workerLanguage = readJson('manifest.json', {}).runtime?.language ?? 'python';
  if (!['python','typescript'].includes(workerLanguage)) throw new Error('Backend language must be python or typescript');
  const workerEntry = workerLanguage === 'typescript' ? 'worker/app_backend.ts' : 'worker/app_backend.py';
  if (buildsUi && !fs.existsSync(path.join(uiRoot, 'package.json'))) {
    throw new Error('A full app needs ui/package.json');
  }
  if (buildsUi && !fs.existsSync(path.join(uiRoot, 'pnpm-lock.yaml'))) {
    throw new Error('A full app needs a committed ui/pnpm-lock.yaml: run pnpm install in ui/ and commit it');
  }
  if (deploysWorker && !committed.has(workerEntry)) {
    throw new Error('This app needs worker/app_backend.py');
  }
  if (shape === 'instructions' && !committed.has('agent/AGENT.md')) {
    throw new Error('An instructions app needs agent/AGENT.md');
  }

  const dirty = run('git', ['status', '--porcelain=v1', '--untracked-files=all'], appRoot);
  if (dirty) throw new Error(`Commit your changes first; the bundle is built from HEAD.\n${dirty}`);

  if (buildsUi) {
    run('pnpm', ['install', '--frozen-lockfile'], uiRoot);
    if (fs.existsSync(path.join(uiRoot, 'src', '__tests__'))) run('pnpm', ['test'], uiRoot);
    run('pnpm', ['exec', 'tsc'], uiRoot);
    run('pnpm', ['exec', 'vite', 'build', '--base', '/'], uiRoot);
    if (!fs.existsSync(path.join(distRoot, 'index.html'))) {
      throw new Error('The UI build did not produce ui/dist/index.html');
    }
    const dirtyAfterBuild = run('git', ['status', '--porcelain=v1', '--untracked-files=all'], appRoot);
    if (dirtyAfterBuild) {
      throw new Error(`The build changed source files; commit them and build again.\n${dirtyAfterBuild}`);
    }
  }
  const sourceSha = run('git', ['rev-parse', 'HEAD'], appRoot);

  const assets = [];
  const visitAssets = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visitAssets(absolute);
      else if (entry.isFile()) {
        const bytes = fs.readFileSync(absolute);
        assets.push({
          path: path.relative(distRoot, absolute).split(path.sep).join('/'),
          contentBase64: bytes.toString('base64'),
          contentType:
            CONTENT_TYPES[path.extname(entry.name).toLowerCase()] || 'application/octet-stream',
          size: bytes.length,
          sha256: hash(bytes),
        });
      }
    }
  };
  if (buildsUi) visitAssets(distRoot);
  assets.sort((left, right) => left.path.localeCompare(right.path));

  const committedPaths = [...committed].sort();
  const workerModules = committedPaths
    .filter(
      (file) =>
        file.startsWith('worker/') &&
        (workerLanguage === 'typescript' ? (file.endsWith('.ts') || file.endsWith('.js')) : file.endsWith('.py')) &&
        !file.split('/').slice(1, -1).includes('migrations')
    )
    .map((file) => {
      const content = readCommitted(file);
      return {
        path: file.slice('worker/'.length),
        content,
        size: Buffer.byteLength(content),
        sha256: hash(content),
      };
    })
    .sort((left, right) => left.path.localeCompare(right.path));

  const migrations = committedPaths
    .filter((file) => /^worker\/migrations\/[^/]+\.sql$/.test(file))
    .map((file) => {
      const sql = readCommitted(file);
      return { name: file.slice('worker/migrations/'.length), sql, size: Buffer.byteLength(sql), sha256: hash(sql) };
    })
    .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));

  const releaseManifest = { ...readJson('manifest.json', {}), shape };
  if (releaseManifest.id !== APP_ID) {
    throw new Error(
      `manifest.json id is ${JSON.stringify(releaseManifest.id)}; it must be the app folder's name, ${APP_ID}`
    );
  }
  const declaredSkills = releaseManifest.skills === undefined ? [] : releaseManifest.skills;
  if (!Array.isArray(declaredSkills)) throw new Error('manifest.json skills must be an array');
  const skills = declaredSkills.map((declaration) => {
    const skillPath = declaration && declaration.path;
    if (typeof skillPath !== 'string' || !/^skills\/[a-z0-9][a-z0-9-]*\/SKILL\.md$/.test(skillPath)) {
      throw new Error('App skill path must be skills/<name>/SKILL.md');
    }
    if (!committed.has(skillPath)) throw new Error(`App skill source is missing: ${skillPath}`);
    const skillMarkdown = readCommitted(skillPath);
    return { path: skillPath, ...readSkillMetadata(skillPath, skillMarkdown), skillMarkdown };
  });
  const agentPackage = committed.has('agent/AGENT.md')
    ? {
        format: 'agent@v1',
        agentMarkdown: readCommitted('agent/AGENT.md'),
        ...(committed.has('agent/README.md')
          ? { readmeMarkdown: readCommitted('agent/README.md') }
          : {}),
        skills,
      }
    : null;

  const serialized = JSON.stringify({
    format: 'effective-app-release/v1',
    appId: APP_ID,
    sourceSha,
    workerLanguage,
    assets,
    workerModules,
    migrations,
    toolCatalog: readJson('mcp/tools.json', []),
    agentPackage,
    // app.yaml is the source of truth for the shape; it overrides manifest.json.
    releaseManifest,
  });
  const bundlePath =
    out ?? path.join(fs.mkdtempSync(path.join(os.tmpdir(), `${APP_ID}-release-`)), 'release.json');
  fs.writeFileSync(bundlePath, serialized, { mode: 0o600 });
  console.log(
    JSON.stringify({
      appId: APP_ID,
      sourceSha,
      bundlePath: path.resolve(bundlePath),
      bundleSha256: hash(serialized),
      bundleSizeBytes: Buffer.byteLength(serialized),
    })
  );
}

try {
  build();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
