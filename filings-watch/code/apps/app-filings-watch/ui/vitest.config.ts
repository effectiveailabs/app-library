import { designSystem } from '@effectiveailabs/design-system/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [designSystem(), react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    server: {
      deps: {
        // The design system ships its styles as StyleX source, so tests
        // compile it like the app's own files.
        inline: [/@effectiveailabs\/design-system/],
      },
    },
  },
});
