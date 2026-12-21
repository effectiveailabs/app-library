import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // The demo's sample issues live in ../demo; a test reads them.
  server: { fs: { allow: ['..'] } },
  resolve: {
    // Tests run against the fictional sample desk (demo/sample-manifest.json), not the
    // customer's manifest.json, so they pass before and after the app is set up.
    alias: [
      {
        find: /^\.\/desk\.generated$/,
        replacement: fileURLToPath(new URL('./src/lib/desk.sample.ts', import.meta.url)),
      },
    ],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    server: {
      deps: {
        inline: [/@effectiveailabs\/ui/],
      },
    },
  },
});
