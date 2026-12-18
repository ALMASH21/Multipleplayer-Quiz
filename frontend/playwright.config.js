import { defineConfig, devices } from '@playwright/test';

// Dedicated ports keep the E2E stack isolated from a developer's dev servers
// (backend 4000, frontend 5173) and from any real OpenAI key in a local .env.
const MOCK_PORT = 4100;
const BACKEND_PORT = 4101;
const FRONTEND_PORT = 4173;

const FRONTEND_ORIGIN = `http://127.0.0.1:${FRONTEND_PORT}`;
const BACKEND_ORIGIN = `http://127.0.0.1:${BACKEND_PORT}`;
const MOCK_ORIGIN = `http://127.0.0.1:${MOCK_PORT}`;

export const E2E = Object.freeze({
  MOCK_PORT,
  BACKEND_PORT,
  FRONTEND_PORT,
  BACKEND_ORIGIN,
  FRONTEND_ORIGIN,
});

export default defineConfig({
  testDir: './e2e',
  // Room creation is rate-limited per IP (10/hour) and the backend holds room
  // state in memory, so keep every spec on the same worker and start each run
  // from fresh servers.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: FRONTEND_ORIGIN,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node e2e/mock-openai.mjs',
      url: `${MOCK_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 15_000,
      env: { MOCK_OPENAI_PORT: String(MOCK_PORT) },
    },
    {
      command: 'npm start',
      cwd: '../Backend',
      url: `${BACKEND_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(BACKEND_PORT),
        MONGODB_URI: process.env.E2E_MONGODB_URI || 'mongodb://127.0.0.1:27017/quizpop_e2e',
        OPENAI_API_KEY: 'e2e-test-key',
        OPENAI_BASE_URL: `${MOCK_ORIGIN}/v1`,
        OPENAI_MODEL: 'mock-model',
        CORS_ORIGINS: `${FRONTEND_ORIGIN},http://localhost:${FRONTEND_PORT}`,
      },
    },
    {
      command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${FRONTEND_PORT} --strictPort`,
      url: FRONTEND_ORIGIN,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        VITE_SERVER_URL: BACKEND_ORIGIN,
      },
    },
  ],
});
