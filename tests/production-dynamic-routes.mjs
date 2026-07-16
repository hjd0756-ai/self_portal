import { execFile, spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const port = 3100
const origin = `http://127.0.0.1:${port}`
const directory = await mkdtemp(join(tmpdir(), 'portal-production-'))
const databasePath = join(directory, 'portal.db')
const cli = resolve('node_modules/next/dist/bin/next')
const child = spawn(process.execPath, [cli, 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  cwd: process.cwd(),
  env: { ...process.env, PORTAL_DB_PATH: databasePath },
  stdio: 'ignore',
  windowsHide: true,
})

async function waitUntilReady() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(origin)
      if (response.ok) return
    } catch {}
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100))
  }
  throw new Error('Production server did not become ready')
}

try {
  await waitUntilReady()
  const payload = {
    slug: 'production-live', space: 'life', name: '生产动态验证', subtitle: 'PRODUCTION LIVE',
    description: '生产模式状态变更验证', icon: 'spark', accent: '#819fff', sortOrder: 25,
    enabled: true, path: '/scenes/production-live', builtIn: true,
  }
  const response = await fetch(`${origin}/api/scenes`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  })
  if (!response.ok) throw new Error(`Could not create production acceptance scene: ${response.status} ${await response.text()}`)

  for (const path of ['/', '/settings']) {
    const html = await (await fetch(`${origin}${path}`)).text()
    if (!html.includes('生产动态验证')) throw new Error(`${path} did not reflect SQLite state changed after next start`)
  }

  const manifest = JSON.parse(await readFile(resolve('.next/prerender-manifest.json'), 'utf8'))
  for (const path of ['/', '/settings']) {
    if (Object.hasOwn(manifest.routes, path)) throw new Error(`${path} is still listed as a permanent prerendered route`)
  }
  console.log('Production pages reflect post-start SQLite changes and are absent from the prerender manifest')
} finally {
  if (child.pid) {
    await execFileAsync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }).catch(() => {})
  }
  await rm(directory, { recursive: true, force: true })
}
