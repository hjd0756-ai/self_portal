import { route } from '@/lib/http'
import { portalService } from '@/lib/portal'

export function GET(request: Request) {
  return route(() => portalService.searchScenes(new URL(request.url).searchParams.get('q') ?? ''))
}
