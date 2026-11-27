import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import i18n from '../i18n';

// Pages load their code on first visit, which can be slow while many test files run.
configure({ asyncUtilTimeout: 5000 });

// Headless UI observes element sizes, which jsdom does not support.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {
      /* not needed */
    }
    unobserve() {
      /* not needed */
    }
    disconnect() {
      /* not needed */
    }
  },
);

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});
