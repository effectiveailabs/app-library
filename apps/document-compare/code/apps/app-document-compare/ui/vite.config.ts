import { themePlugin } from '@effectiveai/app-sdk/client';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import manifest from '../manifest.json';

// The app's host serves every file under assets/ as immutable. Vite's default
// output directory is assets/ and all files there are content-hashed. Do not
// place non-fingerprinted files in public/assets/.
//
// `base` and `server` serve an Effective agent session's preview;
// build-release.mjs builds with base '/'.
const base = `/teamapps/${manifest.id}/`;

export default defineConfig({
  base,
  plugins: [themePlugin(), tailwindcss(), react()],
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
