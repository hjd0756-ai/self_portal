import { readJson, route } from '@/lib/http'
import { portalService } from '@/lib/portal'

export function PUT(request: Request) {
  return route(async () => portalService.setFocus(await readJson(request) as never))
}

export function DELETE() {
  return route(() => {
    portalService.clearFocus()
    return null
  })
}
