import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5000',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm start',
    url: 'http://localhost:5000/api/health',
    timeout: 30000,
    reuseExistingServer: false,
    env: {
      MEMORY_ONLY: process.env.E2E_MONGO ? 'false' : 'true',
      SESSION_SECRET: 'test-only-temporary-local-playwright-secret',
    },
  },
})
