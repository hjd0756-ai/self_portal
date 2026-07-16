import { createServer } from 'node:http'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cleanupFailedStart, completeServerStart, startServer, stopServer, type CleanupOperations, type StartOperations } from '../e2e/server-lifecycle'

it('removes partial state and awaits process and port shutdown when readiness fails', async () => {
  let processRunning = true
  let portListening = true
  let partialState = false
  const readinessError = new Error('forced readiness failure')
  const operations: StartOperations = {
    acquireIdentity: async () => ({ CreationDate: '2026-07-16T00:00:00.000Z', CommandLine: 'node next --port 3102' }),
    writeState: async () => { partialState = true },
    waitUntilReady: async () => { throw readinessError },
    cleanup: async (_pid, identity) => {
      expect(identity?.CommandLine).toContain('next --port 3102')
      processRunning = false
      portListening = false
      partialState = false
    },
  }

  await expect(completeServerStart(4242, 'portal.db', 'server-state.json', operations)).rejects.toBe(readinessError)
  expect(processRunning).toBe(false)
  expect(portListening).toBe(false)
  expect(partialState).toBe(false)
})

it('does not spawn when the server state path is missing', async () => {
  const previous = process.env.PORTAL_E2E_STATE_FILE
  delete process.env.PORTAL_E2E_STATE_FILE
  let spawned = false
  try {
    await expect(startServer('portal.db', () => { spawned = true; throw new Error('must not spawn') })).rejects.toThrow('PORTAL_E2E_STATE_FILE is required')
    expect(spawned).toBe(false)
  } finally {
    if (previous === undefined) delete process.env.PORTAL_E2E_STATE_FILE
    else process.env.PORTAL_E2E_STATE_FILE = previous
  }
})

it('uses the retained child kill path and awaits port, PID and state cleanup when identity lookup fails', async () => {
  const events: string[] = []
  let lookupCount = 0
  const operations: CleanupOperations = {
    lookup: async () => { lookupCount += 1; if (lookupCount === 1) throw new Error('CIM unavailable'); events.push('pid-absent'); return null },
    killTree: async () => { throw new Error('tree kill must not run without verified identity') },
    waitPortClosed: async () => { events.push('port-closed') },
    removeState: async () => { events.push('state-removed') },
    delay: async () => {},
  }
  await cleanupFailedStart(4242, null, 'partial-state.json', () => { events.push('child-killed'); return true }, operations)
  expect(events).toEqual(['child-killed', 'port-closed', 'pid-absent', 'state-removed'])
})

it('attaches cleanup failure to the original startup error', async () => {
  const startupError = new Error('readiness failed')
  const cleanupError = new Error('cleanup failed')
  const operations: StartOperations = {
    acquireIdentity: async () => ({ CreationDate: 'date', CommandLine: 'node next --port 3102' }),
    writeState: async () => {},
    waitUntilReady: async () => { throw startupError },
    cleanup: async () => { throw cleanupError },
  }
  await expect(completeServerStart(4242, 'portal.db', 'state.json', operations)).rejects.toBe(startupError)
  expect((startupError as Error & { cleanupError?: unknown }).cleanupError).toBe(cleanupError)
})

it.each([404, 500])('fails teardown when the tracked PID is absent but the dedicated restart port has an orphan listener returning %i', async (status) => {
  const directory = await mkdtemp(join(tmpdir(), 'portal-stop-'))
  const stateFile = join(directory, 'server-state.json')
  const listener = createServer((_request, response) => { response.statusCode = status; response.end('orphan') })
  try {
    await new Promise<void>((resolve, reject) => listener.listen(3102, '127.0.0.1', resolve).once('error', reject))
    await writeFile(stateFile, JSON.stringify({
      pid: 2147483647, creationDate: 'absent', commandLine: 'node next --port 3102', databasePath: 'portal.db', stateFile,
    }), 'utf8')
    await expect(stopServer(stateFile)).rejects.toThrow('Server did not become stopped')
  } finally {
    await new Promise<void>((resolve) => listener.close(() => resolve()))
    await rm(directory, { recursive: true, force: true })
  }
}, 15_000)

it('fails teardown when the tracked PID is absent but the dedicated restart port has a hung orphan listener', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'portal-stop-'))
  const stateFile = join(directory, 'server-state.json')
  const listener = createServer(() => undefined)
  try {
    await new Promise<void>((resolve, reject) => listener.listen(3102, '127.0.0.1', resolve).once('error', reject))
    await writeFile(stateFile, JSON.stringify({
      pid: 2147483647, creationDate: 'absent', commandLine: 'node next --port 3102', databasePath: 'portal.db', stateFile,
    }), 'utf8')
    await expect(stopServer(stateFile)).rejects.toThrow('Server did not become stopped')
  } finally {
    await new Promise<void>((resolve) => listener.close(() => resolve()))
    await rm(directory, { recursive: true, force: true })
  }
}, 15_000)
