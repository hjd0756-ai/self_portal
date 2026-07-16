import { PortalHome } from '@/components/portal-home'
import { portalService } from '@/lib/portal'
import { checkSpaceHealth, type SpaceAvailability } from '@/spaces/health'
import { getSpaceRegistration } from '@/spaces/registry'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const registration = getSpaceRegistration('second-brain')
  const availabilityPromise: Promise<SpaceAvailability> = registration
    ? checkSpaceHealth(registration)
    : Promise.resolve('offline')

  let data
  let error: string | undefined
  try {
    data = portalService.getHomeData()
  } catch {
    error = '门户数据暂时无法读取'
  }

  const availability = await availabilityPromise
  return <PortalHome data={data} error={error} spaceStatuses={{ 'second-brain': availability }} />
}
