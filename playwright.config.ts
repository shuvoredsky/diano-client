import { defineConfig, devices } from '@playwright/test';

const APP_PORT = 3005;
const MOCK_API_PORT = 4010;
const BASE_URL = `http://127.0.0.1:${APP_PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'off',
    headless: true,
  },
  webServer: [
    {
      command: 'node tests/e2e/mock-api/server.mjs',
      url: `http://127.0.0.1:${MOCK_API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npx.cmd next dev -p ${APP_PORT} -H 127.0.0.1`,
      url: BASE_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        API_BASE_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        NEXT_PUBLIC_SITE_URL: BASE_URL,
        NEXT_PUBLIC_API_BASE_PATH: '/api/proxy',
        NEXT_PUBLIC_SOCKET_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        DISABLE_SERVER_FETCH_CACHE: '1',
      },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
  ],
});
