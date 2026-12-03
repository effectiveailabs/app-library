import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { themePlugin } from '@effectiveai/app-sdk/client';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// CDN cache-control invariant: the CDN worker treats ALL files under
// assets/ as immutable (Cache-Control: public, max-age=31536000, immutable).
// Vite's default output directory is assets/ and all files there are
// content-hashed. Do not place non-fingerprinted files in public/assets/.
// The app's ID is its folder's name, apps/<app ID>/.
const APP_ID = path.basename(fileURLToPath(new URL('..', import.meta.url)));

export default defineConfig({
  base: `/teamapps/${APP_ID}/`,
  plugins: [themePlugin(), tailwindcss(), react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    allowedHosts: true,
    proxy: {
      [`/teamapps/${APP_ID}/api`]: {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
      [`/teamapps/${APP_ID}/rest`]: {
        target: 'http://localhost:5050',
        changeOrigin: true,
      },
    },
  },
});
