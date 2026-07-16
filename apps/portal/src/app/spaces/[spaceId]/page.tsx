import Link from 'next/link'
import { redirect } from 'next/navigation'
import { checkSpaceHealth, type SpaceStatus } from '@/spaces/health'
import { getSpaceRegistration } from '@/spaces/registry'

export const dynamic = 'force-dynamic'

function StatusActions({ spaceId }: { spaceId: string }) {
  return (
    <div className="space-launcher__actions">
      <form action={`/spaces/${spaceId}`}>
        <button type="submit">检查空间状态</button>
      </form>
      <Link href="/">返回门户</Link>
    </div>
  )
}

export default async function SpaceLauncher({ params }: { params: Promise<{ spaceId: string }> }) {
  const { spaceId } = await params
  const registration = getSpaceRegistration(spaceId)
  const status: SpaceStatus = registration ? await checkSpaceHealth(registration) : 'unknown'

  if (status === 'unknown' || !registration) {
    return (
      <main className="space-launcher">
        <section className="space-launcher__panel">
          <h1>这个空间还不存在</h1>
          <p>门户中没有找到这个空间的注册信息。</p>
          <div className="space-launcher__actions">
            <Link href="/">返回门户</Link>
            <Link href="/settings">场景设置</Link>
          </div>
        </section>
      </main>
    )
  }

  if (status === 'ready') redirect(`${registration.manifest.basePath}/home`)

  const incompatible = status === 'incompatible'
  return (
    <main className="space-launcher">
      <section className="space-launcher__panel" aria-labelledby="space-status-title">
        <p className="space-launcher__name">{registration.manifest.name}</p>
        <h1 id="space-status-title">{incompatible ? '空间版本暂不兼容' : '空间尚未启动'}</h1>
        <p>
          {incompatible
            ? '空间正在响应，但协议版本与门户不兼容。请更新空间后再检查。'
            : '第二大脑独立应用当前没有响应。启动空间后，再从这里检查状态。'}
        </p>
        <StatusActions spaceId={spaceId} />
      </section>
    </main>
  )
}
