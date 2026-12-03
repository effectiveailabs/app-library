import { fileURLToPath } from 'node:url';
import { themePlugin } from '@effectiveai/app-sdk/client';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import manifest from '../manifest.json';
import {
  deployProblems,
  readConfig,
  WORKER_COPY,
  workerCopyIsCurrent,
} from '../tools/rate-watch-config.mjs';

const appRoot = fileURLToPath(new URL('..', import.meta.url));

// manifest.json sets the app up for a customer, and the backend reads a copy of it in
// worker/app_config.py. A build (what `app publish` and build-release.mjs ship) stops until
// manifest.json is filled in and the copy is current, so a deploy never ships an unconfigured
// app or an interface and a backend set up differently. The dev server only needs the copy current.
function manifestReady(): Plugin {
  let building = false;
  return {
    name: 'rate-watch-manifest-ready',
    configResolved(config) {
      building = config.command === 'build';
    },
    buildStart() {
      const result = readConfig(appRoot);
      if (result.errors.length)
        this.error(`manifest.json has problems:\n  ${result.errors.join('\n  ')}`);
      const problems = building
        ? deployProblems(appRoot, result)
        : workerCopyIsCurrent(appRoot, result.python)
          ? []
          : [`${WORKER_COPY} is stale: run node tools/configure.mjs`];
      if (problems.length) this.error(`manifest.json is not ready:\n  ${problems.join('\n  ')}`);
    },
  };
}

// The app's host serves every file under assets/ as immutable. Vite's default
// output directory is assets/ and all files there are content-hashed. Do not
// place non-fingerprinted files in public/assets/.
//
// `base` and `server` serve an Effective agent session's preview;
// build-release.mjs builds with base '/'.
const base = `/teamapps/${manifest.id}/`;

export default defineConfig({
  base,
  plugins: [manifestReady(), themePlugin(), tailwindcss(), react()],
  server: {
    allowedHosts: true,
    proxy: {
      [`${base}api`]: {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
      [`${base}rest`]: {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
    },
  },
});
