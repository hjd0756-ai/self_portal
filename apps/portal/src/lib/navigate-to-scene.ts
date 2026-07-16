import type { Scene } from '@/lib/contracts'
import { isSafeInternalPath } from '@/lib/safe-internal-path'

export const recentVisitTimeoutMs = 1_200

type SceneDestination = Pick<Scene, 'slug' | 'path'>
type SceneRouter = { push(path: string): void }

export async function recordRecentVisit(sceneSlug: string, timeoutMs = recentVisitTimeoutMs): Promise<void> {
  const controller = new AbortController()
  let timeout: ReturnType<typeof setTimeout> | undefined
  const request = fetch('/api/recent', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sceneSlug }),
    signal: controller.signal,
  }).then((response) => {
    if (!response.ok) throw new Error(`Recent visit request failed with ${response.status}`)
  })
  const deadline = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => {
      controller.abort()
      reject(new Error('Recent visit request timed out'))
    }, timeoutMs)
  })

  try {
    await Promise.race([request, deadline])
  } finally {
    if (timeout) clearTimeout(timeout)
  }
}

export async function navigateToScene(router: SceneRouter, scene: SceneDestination, timeoutMs = recentVisitTimeoutMs): Promise<boolean> {
  if (!isSafeInternalPath(scene.path)) return false
  try {
    await recordRecentVisit(scene.slug, timeoutMs)
  } catch {}
  router.push(scene.path)
  return true
}
