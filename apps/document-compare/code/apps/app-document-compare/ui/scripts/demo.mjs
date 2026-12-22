// Run the app locally with synthetic sample data: `pnpm demo` from ui/.
//
// Starts the Python backend with the sample data (../demo/server.py) and the interface's Vite dev
// server, both on 127.0.0.1, and prints the address to open. Needs Python 3.10 or later with PyMuPDF
// (demo/requirements.txt): it uses ../.venv when there is one, or set PYTHON. No Effective account or
// SERFF access. Ctrl+C stops both and discards all data.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const venv = fileURLToPath(new URL('../../.venv/bin/python', import.meta.url));
const python = process.env.PYTHON ?? (existsSync(venv) ? venv : 'python3');
const serverScript = fileURLToPath(new URL('../../demo/server.py', import.meta.url));
const backend = spawn(python, [serverScript, '--port', '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
backend.on('error', (error) => {
  console.error(`Could not start ${python}: ${error.message}. Set PYTHON to a Python 3.10+ interpreter.`);
  process.exit(1);
});
backend.on('exit', (code) => {
  if (code) {
    console.error(`The demo backend stopped (exit ${code}).`);
    process.exit(code);
  }
});

const { port, comparisons } = await new Promise((resolve, reject) => {
  createInterface({ input: backend.stdout }).once('line', (line) => {
    try {
      resolve(JSON.parse(line));
    } catch {
      reject(new Error(`Unexpected backend output: ${line}`));
    }
  });
});

const uiRoot = fileURLToPath(new URL('..', import.meta.url));
const probe = await createServer({ root: uiRoot, logLevel: 'silent', server: { middlewareMode: true } });
const base = probe.config.base;
await probe.close();

const server = await createServer({
  root: uiRoot,
  server: {
    host: '127.0.0.1',
    // The backend answers /api/...; strip the app's base path on the way.
    proxy: { [`${base}api`]: { target: `http://127.0.0.1:${port}`, rewrite: (p) => p.slice(base.length - 1) } },
  },
});
await server.listen();
console.log(`\nSample data: ${comparisons} comparisons of fictional forms. Open ${server.resolvedUrls.local[0]}\n`);

const stop = async () => {
  backend.kill();
  await server.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
