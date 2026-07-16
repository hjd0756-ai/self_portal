import { readJson, route } from '@/lib/http'
import { portalService } from '@/lib/portal'

export function GET() {
  return route(() => portalService.getHomeData().recent)
}

export function POST(request: Request) {
  return route(async () => {
    const body = await readJson(request) as { sceneSlug?: unknown; visitedAt?: unknown }
    portalService.recordVisit(body?.sceneSlug as never, body?.visitedAt as never)
    return portalService.getHomeData().recent
  })
}
