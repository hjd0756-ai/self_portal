import { parseSpaceHealth } from '@self-portal/space-contract'
import type { SpaceRegistration } from './registry'

export type SpaceAvailability = 'ready' | 'offline' | 'incompatible'
export type SpaceStatus = SpaceAvailability | 'unknown'

export async function checkSpaceHealth(
  registration: SpaceRegistration,
  options: { fetch?: typeof fetch; timeoutMs?: number } = {},
): Promise<SpaceAvailability> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 700)

  try {
    const url = `${registration.origin}${registration.manifest.basePath}${registration.manifest.healthPath}`
    const response = await (options.fetch ?? fetch)(url, {
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) return 'offline'

    try {
      parseSpaceHealth(await response.json(), registration.manifest)
      return 'ready'
    } catch {
      return 'incompatible'
    }
  } catch {
    return 'offline'
  } finally {
    clearTimeout(timer)
  }
}
