import { readJson, route } from '@/lib/http'
import { portalService } from '@/lib/portal'

export function GET() {
  return route(() => portalService.listScenesForManagement())
}

export function PUT(request: Request) {
  return route(async () => {
    const body = await readJson(request) as { orderedSlugs?: unknown }
    return portalService.reorderScenes(body?.orderedSlugs as never)
  })
}

export function POST(request: Request) {
  return route(async () => portalService.createScene(await readJson(request) as never))
}
