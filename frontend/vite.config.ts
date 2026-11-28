import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Same origin for the browser, so the session cookie works without CORS.
    // API_PORT lets the end-to-end tests run their own API next to the dev one.
    proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? 8000}` },
  },
  build: {
    rolldownOptions: {
      output: {
        // Libraries change less often than app code, so browsers can keep them cached.
        // Module paths always use forward slashes, also on Windows.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)\// },
            { name: 'router', test: /node_modules\/react-router\// },
            { name: 'query', test: /node_modules\/@tanstack\// },
            { name: 'i18n', test: /node_modules\/(i18next|react-i18next)\// },
            { name: 'ui', test: /node_modules\/(@headlessui|@heroicons|react-toastify)\// },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: false,
    // Whole-app tests load pages on demand; under parallel load that can take a few seconds.
    testTimeout: 15_000,
  },
});
