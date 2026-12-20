import { fileURLToPath } from 'node:url';
import { themePlugin } from '@effectiveai/app-sdk/client';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import sampleManifest from '../demo/sample-manifest.json';
import manifest from '../manifest.json';
import { buildAll, deployProblems, staleOutputs } from '../tools/desk-config.mjs';

const appRoot = fileURLToPath(new URL('..', import.meta.url));
// `pnpm demo` shows the fictional sample desk (demo/sample-manifest.json).
const sample = process.env.FILING_DESK_SAMPLE === '1';

// manifest.json sets the app up for a customer, and the backend and this interface read generated
// copies of it (tools/configure.mjs). A build (what `app publish` and build-release.mjs ship) stops
// until manifest.json is filled in and every copy is current, so a deploy never ships an
// unconfigured app or an interface and a backend set up differently. The dev server only needs the
// copies current.
function manifestReady(): Plugin {
  let building = false;
  return {
    name: 'filing-desk-manifest-ready',
    configResolved(config) {
      building = config.command === 'build';
    },
    buildStart() {
      const results = buildAll(appRoot);
      const problems = building
        ? deployProblems(appRoot, results)
        : [
            ...results.flatMap((r) => r.errors),
            ...results
              .flatMap((r) => staleOutputs(appRoot, r.outputs))
              .map((file) => `${file} is stale: run node tools/configure.mjs`),
          ];
      if (problems.length)
        this.error(`The desk settings are not ready:\n  ${problems.join('\n  ')}`);
    },
    transformIndexHtml(html) {
      const title = (sample ? sampleManifest : manifest).title.replace(/[<&]/g, '');
      return html.replace('%DESK_TITLE%', title);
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
  resolve: {
    alias: sample
      ? [
          {
            find: /^\.\/desk\.generated$/,
            replacement: fileURLToPath(new URL('./src/lib/desk.sample.ts', import.meta.url)),
          },
        ]
      : [],
  },
  server: {
    allowedHosts: true,
    proxy: {
      [`${base}api`]: {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
    },
  },
});
