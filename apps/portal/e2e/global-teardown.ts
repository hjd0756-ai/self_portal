import { access, rm } from 'node:fs/promises'
import type { FullConfig } from '@playwright/test'
import { stopServer } from './server-lifecycle'

export default async function globalTeardown(config: FullConfig) {
  const { stateFile, tempDirectory, port } = config.metadata as Record<string, string>
  process.env.PORTAL_E2E_STATE_FILE = stateFile
  process.env.PORTAL_E2E_PORT = port
  await stopServer()
  await rm(tempDirectory, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
  try {
    await access(tempDirectory)
    throw new Error(`E2E temp directory remains after cleanup: ${tempDirectory}`)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}
