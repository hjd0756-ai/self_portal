import { readJson, route } from '@/lib/http'
import { portalService } from '@/lib/portal'

export function GET() {
  return route(() => {
    const home = portalService.getHomeData()
    return [...home.work, ...home.life]
  })
}

export function POST(request: Request) {
  return route(async () => portalService.createScene(await readJson(request) as never))
}
