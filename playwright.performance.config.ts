import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3001';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/performance.spec.ts',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-performance-report', open: 'never' }],
  ],
  timeout: 60_000,

  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    trace: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium-performance',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],

  webServer: {
    command:
      'pnpm exec next start --hostname 127.0.0.1 --port 3001',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});