import { defineConfig } from '@playwright/test'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const tempDirectory = join(tmpdir(), `portal-restart-e2e-${randomUUID()}`)
const databasePath = join(tempDirectory, 'portal.db')
const stateFile = join(tempDirectory, 'server-state.json')

export default defineConfig({
  testDir: './e2e',
  testMatch: /portal\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  projects: [
    { name: 'Portal restart Chrome', use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } } },
  ],
  use: {
    baseURL: 'http://127.0.0.1:3102',
    screenshot: 'only-on-failure',
  },
  metadata: { databasePath, stateFile, tempDirectory, port: '3102' },
})
