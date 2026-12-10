import { defineConfig, devices } from '@playwright/test';

const DEV_APP_PORT = 3005;
const PROD_APP_PORT = 3006;
const MOCK_API_PORT = 4010;
const DEV_BASE_URL = `http://127.0.0.1:${DEV_APP_PORT}`;
const PROD_BASE_URL = `http://127.0.0.1:${PROD_APP_PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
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
      command: `npx.cmd next dev -p ${DEV_APP_PORT} -H 127.0.0.1`,
      url: DEV_BASE_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        API_BASE_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        NEXT_PUBLIC_SITE_URL: DEV_BASE_URL,
        NEXT_PUBLIC_API_BASE_PATH: '/api/proxy',
        NEXT_PUBLIC_SOCKET_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        DISABLE_SERVER_FETCH_CACHE: '1',
      },
    },
    {
      command: 'node scripts/start-prod-e2e.mjs',
      url: PROD_BASE_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        PROD_APP_PORT: String(PROD_APP_PORT),
        API_BASE_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        NEXT_PUBLIC_SITE_URL: PROD_BASE_URL,
        NEXT_PUBLIC_API_BASE_PATH: '/api/proxy',
        NEXT_PUBLIC_SOCKET_URL: `http://127.0.0.1:${MOCK_API_PORT}`,
        E2E_LOCAL_MOCK_IMAGES: '1',
      },
    },
  ],
  projects: [
    {
      name: 'chromium-dev',
      testMatch: /.*\.spec\.ts/,
      testIgnore: /prod-smoke\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: DEV_BASE_URL,
      },
    },
    {
      name: 'chromium-prod-smoke',
      testMatch: /prod-smoke\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: PROD_BASE_URL,
      },
    },
    {
      name: 'webkit-critical',
      testMatch: /critical-flows\.spec\.ts/,
      use: {
        ...devices['Desktop Safari'],
        baseURL: DEV_BASE_URL,
      },
    },
  ],
});
