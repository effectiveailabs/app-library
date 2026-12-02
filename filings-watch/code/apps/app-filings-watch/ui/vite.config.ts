import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { themePlugin } from '@effectiveai/app-sdk/client';
import { designSystem } from '@effectiveailabs/design-system/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The UI only needs to know that email is configured. Keep the recipient list out of assets.
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const emailAlertsAvailable = manifest.effectiveCapabilities?.includes('emails:send')
  && manifest.effectiveCapabilities?.includes('users:view')
  && Boolean(manifest.effectiveCapabilityBindings?.emailRecipients?.length);

// The app's host serves every file under assets/ as immutable. Vite's default
// output directory is assets/ and all files there are content-hashed. Do not
// place non-fingerprinted files in public/assets/.
//
// `base` and `server` serve an Effective agent session's preview;
// build-release.mjs builds with base '/'.
//
// `designSystem()` adds the StyleX plugin, which compiles the design system's
// styles and the app's own `stylex.create` calls, pre-bundles the design system
// for the dev server and keeps the build to the icons the app names. StyleX
// finds the packages to compile from the nearest package.json, so run Vite
// from this folder.
export default defineConfig({
  define: {
    'import.meta.env.VITE_WATCH_EMAIL_AVAILABLE': JSON.stringify(String(Boolean(emailAlertsAvailable))),
  },
  base: '/teamapps/app-filings-watch/',
  plugins: [themePlugin(), designSystem(), react()],
  server: {
    allowedHosts: true,
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
    proxy: {
      '/teamapps/app-filings-watch/api': {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
      '/teamapps/app-filings-watch/rest': {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
    },
  },
});
