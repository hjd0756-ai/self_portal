import { defineConfig } from '@playwright/test'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const tempDirectory = join(tmpdir(), `portal-v1-e2e-${randomUUID()}`)
const databasePath = join(tempDirectory, 'portal.db')
const stateFile = join(tempDirectory, 'server-state.json')
process.env.PORTAL_E2E_STATE_FILE = stateFile

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  projects: [
    { name: 'Desktop Chrome', use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } } },
    { name: 'Mobile Chrome', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true } },
  ],
  use: {
    baseURL: 'http://127.0.0.1:3200',
    screenshot: 'only-on-failure',
  },
  metadata: { databasePath, stateFile, tempDirectory },
})
