import { readJson, route } from '@/lib/http'
import { portalService } from '@/lib/portal'

type Context = { params: Promise<{ slug: string }> }

export function GET(_request: Request, context: Context) {
  return route(async () => portalService.getScene((await context.params).slug))
}

export function PUT(request: Request, context: Context) {
  return route(async () => portalService.updateScene((await context.params).slug, await readJson(request) as never))
}

export function DELETE(_request: Request, context: Context) {
  return route(async () => {
    portalService.deleteScene((await context.params).slug)
    return null
  })
}
