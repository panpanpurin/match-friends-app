import { defineConfig, devices } from '@playwright/test';

// Own ports and database, so the tests can run while `npm run dev` is open.
const API_PORT = 8001;
const WEB_PORT = 5174;
const CI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  // The tests share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // A fresh database with the demo data on every run.
      command: `uv run python ../e2e/prepare_db.py && uv run uvicorn app.main:app --port ${API_PORT} --no-proxy-headers --timeout-graceful-shutdown 2`,
      cwd: '../backend',
      url: `http://127.0.0.1:${API_PORT}/api/docs`,
      env: { POSTGRES_DB: 'atlax_e2e', SIGNUP_ATTEMPTS_PER_ADDRESS: '1000' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run dev -w frontend -- --port ${WEB_PORT}`,
      cwd: '..',
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT: String(API_PORT) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
