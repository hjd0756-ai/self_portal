import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const execFileAsync = promisify(execFile)
const port = 3200

type ServerState = { pid: number; creationDate: string; commandLine: string; databasePath: string; stateFile: string }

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

async function waitReady(expected: boolean) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`)
      if (expected && response.ok) return
    } catch { if (!expected) return }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100))
  }
  throw new Error(`Server did not become ${expected ? 'ready' : 'stopped'} within 10 seconds`)
}

export async function startServer(databasePath: string) {
  const cli = resolve('node_modules/next/dist/bin/next')
  const child = spawn(process.execPath, [cli, 'dev', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd: process.cwd(), env: { ...process.env, PORTAL_DB_PATH: databasePath }, stdio: 'ignore', windowsHide: true, detached: true,
  })
  if (!child.pid) throw new Error('Failed to start Next.js E2E server')
  child.unref()
  let info = null
  for (let attempt = 0; attempt < 30 && !info; attempt += 1) {
    info = await processInfo(child.pid)
    if (!info) await new Promise((resolveDelay) => setTimeout(resolveDelay, 50))
  }
  if (!info) throw new Error('Could not verify E2E server process identity')
  const state: ServerState = { pid: child.pid, creationDate: info.CreationDate, commandLine: info.CommandLine, databasePath, stateFile: statePath() }
  await writeFile(state.stateFile, JSON.stringify(state), 'utf8')
  await waitReady(true)
  return state
}

export async function stopServer(explicitStateFile?: string) {
  const state = JSON.parse(await readFile(explicitStateFile ?? statePath(), 'utf8')) as ServerState
  const info = await processInfo(state.pid)
  if (!info) return state
  if (info.CreationDate !== state.creationDate || !info.CommandLine.includes('next') || !info.CommandLine.includes(`--port ${port}`)) {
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
