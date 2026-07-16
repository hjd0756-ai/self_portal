import { PortalHome } from '@/components/portal-home'
import { portalService } from '@/lib/portal'

export const dynamic = 'force-dynamic'

export default function Home() {
  let data
  try {
    data = portalService.getHomeData()
  } catch {
    return <PortalHome error="门户数据暂时无法读取" />
  }
  return <PortalHome data={data} />
}
