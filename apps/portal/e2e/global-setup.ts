import { mkdir } from 'node:fs/promises'
import type { FullConfig } from '@playwright/test'
import { startServer } from './server-lifecycle'

export default async function globalSetup(config: FullConfig) {
  const { databasePath, stateFile, tempDirectory } = config.metadata as Record<string, string>
  process.env.PORTAL_E2E_STATE_FILE = stateFile
  await mkdir(tempDirectory, { recursive: true })
  await startServer(databasePath)
}
