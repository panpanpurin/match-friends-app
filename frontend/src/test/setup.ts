import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';
import i18n from '../i18n';

// A safety margin for slow CI machines; most waits end within milliseconds.
configure({ asyncUtilTimeout: 5000 });

// Pages load their code on first visit (React.lazy). Loading every page before the tests keeps
// the module transform time, which grows when many test files run at once, out of the timed waits.
beforeAll(async () => {
  await Promise.all(
    Object.values(import.meta.glob('../features/**/*Page.tsx')).map((load) => load()),
  );
});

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
