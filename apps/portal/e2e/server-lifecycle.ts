import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { ChildProcess } from 'node:child_process'

const execFileAsync = promisify(execFile)
const defaultPort = 3102
const port = () => Number(process.env.PORTAL_E2E_PORT ?? defaultPort)

export type ProcessIdentity = { CreationDate: string; CommandLine: string }
type ServerState = { pid: number; creationDate: string; commandLine: string; databasePath: string; stateFile: string }
export type StartOperations = {
  acquireIdentity(pid: number): Promise<ProcessIdentity>
  writeState(path: string, state: ServerState): Promise<void>
  waitUntilReady(): Promise<void>
  cleanup(pid: number, identity: ProcessIdentity | null, stateFile: string): Promise<void>
}
export type CleanupOperations = {
  lookup(pid: number): Promise<ProcessIdentity | null>
  killTree(pid: number): Promise<void>
  waitPortClosed(): Promise<void>
  removeState(path: string): Promise<void>
  delay(milliseconds: number): Promise<void>
}
type SpawnProcess = (databasePath: string) => ChildProcess

const statePath = () => {
  const value = process.env.PORTAL_E2E_STATE_FILE
  if (!value) throw new Error('PORTAL_E2E_STATE_FILE is required')
  return value
}

async function processInfo(pid: number) {
  const command = `$p=Get-CimInstance Win32_Process -Filter "ProcessId=${pid}"; if($p){[pscustomobject]@{CreationDate=$p.CreationDate.ToString('o');CommandLine=$p.CommandLine}|ConvertTo-Json -Compress}`
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { windowsHide: true })
  return stdout.trim() ? JSON.parse(stdout.trim()) as { CreationDate: string; CommandLine: string } : null
}

async function acquireIdentity(pid: number) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const info = await processInfo(pid)
    if (info) return info
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 50))
  }
  throw new Error('Could not verify E2E server process identity')
}

async function waitReady(expected: boolean) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port()}/`)
      if (expected && response.ok) return
    } catch { if (!expected) return }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100))
  }
  throw new Error(`Server did not become ${expected ? 'ready' : 'stopped'} within 10 seconds`)
}

async function isPortReady() {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, 700)
  try {
    await fetch(`http://127.0.0.1:${port()}/`, { signal: controller.signal })
    return true
  } catch {
    return timedOut
  } finally {
    clearTimeout(timer)
  }
}

const productionCleanupOperations: CleanupOperations = {
  lookup: processInfo,
  killTree: async (pid) => { await execFileAsync('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }) },
  waitPortClosed: async () => waitReady(false),
  removeState: async (path) => { await rm(path, { force: true }) },
  delay: async (milliseconds) => { await new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds)) },
}

export async function cleanupFailedStart(pid: number, knownIdentity: ProcessIdentity | null, partialStateFile: string, fallbackKill: () => boolean, operations: CleanupOperations = productionCleanupOperations) {
  let cleanupError: unknown
  try {
    let current: ProcessIdentity | null = null
    let fallbackInvoked = false
    try { current = await operations.lookup(pid) } catch { fallbackKill(); fallbackInvoked = true }
    if (current) {
      if (knownIdentity && current.CreationDate !== knownIdentity.CreationDate) throw new Error(`Refusing to clean reused PID ${pid}`)
      if (!current.CommandLine.includes('next') || !current.CommandLine.includes(`--port ${port()}`)) throw new Error(`Refusing to clean unverified PID ${pid}`)
      await operations.killTree(pid)
    } else if (!fallbackInvoked) fallbackKill()
    await operations.waitPortClosed()
    let finalInfo: ProcessIdentity | null = null
    let identityReadError: unknown
    for (let attempt = 0; attempt < 50; attempt += 1) {
      try { finalInfo = await operations.lookup(pid); identityReadError = undefined } catch (error) { identityReadError = error }
      if (!finalInfo && !identityReadError) break
      await operations.delay(100)
    }
    if (identityReadError) throw new Error(`Could not confirm failed-start PID ${pid} exited`, { cause: identityReadError })
    if (finalInfo) throw new Error(`Failed-start E2E server PID ${pid} still exists`)
  } catch (error) { cleanupError = error }
  await operations.removeState(partialStateFile).catch((error) => { cleanupError ??= error })
  if (cleanupError) throw cleanupError
}

export async function completeServerStart(pid: number, databasePath: string, stateFile: string, operations: StartOperations) {
  let identity: ProcessIdentity | null = null
  try {
    identity = await operations.acquireIdentity(pid)
    const state: ServerState = { pid, creationDate: identity.CreationDate, commandLine: identity.CommandLine, databasePath, stateFile }
    await operations.writeState(stateFile, state)
    await operations.waitUntilReady()
    return state
  } catch (originalError) {
    try { await operations.cleanup(pid, identity, stateFile) }
    catch (cleanupError) { Object.assign(originalError as object, { cleanupError }) }
    throw originalError
  }
}

const productionSpawn: SpawnProcess = (databasePath) => {
  const cli = resolve(__dirname, '../../../node_modules/next/dist/bin/next')
  return spawn(process.execPath, [cli, 'dev', '--hostname', '127.0.0.1', '--port', String(port())], {
    cwd: process.cwd(), env: { ...process.env, PORTAL_DB_PATH: databasePath }, stdio: 'ignore', windowsHide: true, detached: true,
  })
}

export async function startServer(databasePath: string, spawnProcess: SpawnProcess = productionSpawn) {
  const partialStateFile = statePath()
  const child = spawnProcess(databasePath)
  if (!child.pid) throw new Error('Failed to start Next.js E2E server')
  child.unref()
  return completeServerStart(child.pid, databasePath, partialStateFile, {
    acquireIdentity,
    writeState: async (path, state) => writeFile(path, JSON.stringify(state), 'utf8'),
    waitUntilReady: async () => waitReady(true),
    cleanup: (pid, identity, stateFile) => cleanupFailedStart(pid, identity, stateFile, () => child.kill()),
  })
}

export async function stopServer(explicitStateFile?: string) {
  const state = JSON.parse(await readFile(explicitStateFile ?? statePath(), 'utf8')) as ServerState
  const info = await processInfo(state.pid)
  if (!info) {
    if (await isPortReady()) throw new Error('Server did not become stopped: orphan listener remains')
    return state
  }
  if (info.CreationDate !== state.creationDate || !info.CommandLine.includes('next') || !info.CommandLine.includes(`--port ${port()}`)) {
    throw new Error(`Refusing to stop unverified PID ${state.pid}`)
  }
  await execFileAsync('taskkill.exe', ['/PID', String(state.pid), '/T', '/F'], { windowsHide: true }).catch(async () => {
    if (await processInfo(state.pid)) throw new Error(`Failed to stop verified E2E server PID ${state.pid}`)
  })
  await waitReady(false)
  if (await processInfo(state.pid)) throw new Error(`E2E server PID ${state.pid} still exists after stop`)
  return state
}

export async function restartServer(explicitStateFile?: string) {
  const state = await stopServer(explicitStateFile)
  process.env.PORTAL_E2E_STATE_FILE = state.stateFile
  await startServer(state.databasePath)
}
