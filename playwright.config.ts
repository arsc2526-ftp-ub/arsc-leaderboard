import { defineConfig, devices } from '@playwright/test';
import { SIM_PORT } from './tests/e2e/accounts.mjs';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests/e2e',
  // One database for every test, so they run one after another.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // Local machines use the installed Chrome; CI downloads Chromium.
      use: { ...devices['Desktop Chrome'], channel: process.env.CI ? undefined : 'chrome' },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        { command: 'node tests/e2e/supabase-sim.mjs', url: `http://127.0.0.1:${SIM_PORT}/rest/v1/rpc/get_leaderboard_standings`, reuseExistingServer: false },
        {
          command: 'npm run dev -- --hostname 127.0.0.1 --port 4173',
          url: baseURL,
          reuseExistingServer: false,
          timeout: 120_000,
          // Set here so that a real project in .env.local is never reached from the tests.
          env: {
            NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${SIM_PORT}`,
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'simulasi',
            NEXT_PUBLIC_SUPABASE_ANON_KEY: 'simulasi',
            SUPABASE_SECRET_KEY: 'simulasi',
            NEXT_TELEMETRY_DISABLED: '1',
          },
        },
      ],
});
