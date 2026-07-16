import { execFile, spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from '@playwright/test'

const execFileAsync = promisify(execFile)
const port = 3100
const origin = `http://127.0.0.1:${port}`
const directory = await mkdtemp(join(tmpdir(), 'portal-production-'))
const databasePath = join(directory, 'portal.db')
const portalRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const monorepoRoot = resolve(portalRoot, '../..')
const cli = resolve(monorepoRoot, 'node_modules/next/dist/bin/next')
const child = spawn(process.execPath, [cli, 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  cwd: portalRoot,
  env: { ...process.env, PORTAL_DB_PATH: databasePath },
  stdio: 'ignore',
  windowsHide: true,
})
let browser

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

async function waitUntilStopped() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      await fetch(origin)
    } catch {
      return
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100))
  }
  throw new Error('Production server did not stop')
}

async function getRecent() {
  const response = await fetch(`${origin}/api/recent`)
  if (!response.ok) throw new Error(`Could not read recent visits: ${response.status}`)
  return (await response.json()).data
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

  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  const scenePrefetches = []
  page.on('request', (request) => {
    const headers = request.headers()
    if (new URL(request.url()).pathname.startsWith('/scenes/') && (headers['next-router-prefetch'] || headers.purpose === 'prefetch')) {
      scenePrefetches.push({ url: request.url(), routerPrefetch: headers['next-router-prefetch'], purpose: headers.purpose })
    }
  })
  await page.goto(origin)
  await page.getByText('还没有最近访问的场景').waitFor()
  await page.waitForTimeout(3_000)
  if (scenePrefetches.length === 0) throw new Error('Production viewport did not issue a scene prefetch request')
  const prefetchedRecent = await getRecent()
  if (prefetchedRecent.length !== 0) throw new Error('Viewport prefetch incorrectly recorded a recent visit')

  const recentResponse = page.waitForResponse((response) => response.url().endsWith('/api/recent') && response.request().method() === 'POST')
  await page.getByRole('link', { name: '进入场景：读书' }).click()
  if (!(await recentResponse).ok()) throw new Error('Tracked scene navigation did not persist the recent visit')
  await page.waitForURL(`${origin}/scenes/reading`)
  await page.getByText('这个空间即将建设').waitFor()
  if ((await getRecent())[0]?.scene?.slug !== 'reading') throw new Error('Real scene click did not record reading as most recent')
  await page.getByRole('link', { name: '返回门户' }).click()
  await page.waitForURL(origin + '/')
  await page.locator('.recent-links a').first().filter({ hasText: '读书' }).waitFor()

  const manifest = JSON.parse(await readFile(resolve(portalRoot, '.next/prerender-manifest.json'), 'utf8'))
  for (const path of ['/', '/settings']) {
    if (Object.hasOwn(manifest.routes, path)) throw new Error(`${path} is still listed as a permanent prerendered route`)
  }
  console.log('Production pages stay dynamic; viewport prefetch is inert and tracked clicks persist before navigation')
} finally {
  await browser?.close().catch(() => {})
  if (child.pid) {
    await execFileAsync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true }).catch(() => {})
    await waitUntilStopped()
  }
  await rm(directory, { recursive: true, force: true })
}
