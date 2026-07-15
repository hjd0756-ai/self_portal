import { completeServerStart, type StartOperations } from '../e2e/server-lifecycle'

it('removes partial state and awaits process and port shutdown when readiness fails', async () => {
  let processRunning = true
  let portListening = true
  let partialState = false
  const readinessError = new Error('forced readiness failure')
  const operations: StartOperations = {
    acquireIdentity: async () => ({ CreationDate: '2026-07-16T00:00:00.000Z', CommandLine: 'node next --port 3200' }),
    writeState: async () => { partialState = true },
    waitUntilReady: async () => { throw readinessError },
    cleanup: async (_pid, identity) => {
      expect(identity?.CommandLine).toContain('next --port 3200')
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
