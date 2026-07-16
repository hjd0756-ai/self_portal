import { defineConfig } from '@playwright/test'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const tempDirectory = join(tmpdir(), `portal-v1-offline-e2e-${randomUUID()}`)
const databasePath = join(tempDirectory, 'portal.db')
const workspaceRoot = join(__dirname, '../..')

export default defineConfig({
  testDir: './e2e',
  testMatch: /space-offline\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  projects: [
    { name: 'Portal-only Desktop Chrome', use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } } },
  ],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm.cmd run dev --workspace @self-portal/portal',
    cwd: workspaceRoot,
    env: { PORTAL_DB_PATH: databasePath },
    url: 'http://127.0.0.1:3100/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
