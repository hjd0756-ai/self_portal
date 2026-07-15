import { defineConfig } from '@playwright/test'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const databasePath = join(tmpdir(), `portal-v1-e2e-${process.pid}.db`)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  globalTeardown: './e2e/global-teardown.ts',
  webServer: {
    command: 'npm.cmd run dev -- --port 3000',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: false,
    env: { ...process.env, PORTAL_DB_PATH: databasePath },
  },
  projects: [
    { name: 'Desktop Chrome', use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } } },
    { name: 'Mobile Chrome', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true } },
  ],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    screenshot: 'only-on-failure',
  },
  metadata: { databasePath },
})
