import Link from 'next/link'
import type { HomeData } from '@/services/portal-service'
import type { SpaceAvailability } from '@/spaces/health'
import { FocusCard } from './focus-card'
import { PortalHeader } from './portal-header'
import { SceneCard } from './scene-card'
import { TrackedSceneLink } from './tracked-scene-link'

const emptyData: HomeData = { work: [], life: [], focus: null, recent: [] }

interface PortalHomeProps {
  data?: HomeData
  error?: string
  spaceStatuses?: Record<string, SpaceAvailability>
}

export function PortalHome({ data = emptyData, error, spaceStatuses = {} }: PortalHomeProps) {
  return (
    <main className="portal-shell">
      <PortalHeader />
      <section className="hero" aria-labelledby="portal-title">
        <div>
          <p className="hero__label">YOUR PRIVATE UNIVERSE</p>
          <h1 id="portal-title">所有重要的生活场景，<br />从这里开始。</h1>
          <p className="hero__copy">一个属于你的统一入口。工作与生活清晰分区，各自独立生长，同时在首页汇聚今天真正值得关注的事情。</p>
        </div>
        <FocusCard focus={data.focus} scenes={[...data.work, ...data.life]} />
      </section>

      <section className="spaces" aria-labelledby="spaces-title">
        <div className="section-intro">
          <div><p>SPACES &amp; SCENES</p><h2 id="spaces-title">进入你的空间</h2></div>
          <p>一个门户，工作与生活清晰分开</p>
        </div>

        {error ? <div className="error-state" role="alert"><p>{error}</p><form action="/"><button type="submit">重新加载</button></form></div> : null}

        <section className="space-group" aria-labelledby="work-title">
          <div className="space-heading"><span>WORK SPACE</span><h2 id="work-title">工作空间</h2></div>
          <div className="work-grid">{data.work.map((scene) => <SceneCard key={scene.slug} scene={scene} variant="work" spaceStatus={spaceStatuses[scene.slug]} />)}</div>
        </section>

        <section className="space-group" aria-labelledby="life-title">
          <div className="space-heading"><span>LIFE SCENES</span><h2 id="life-title">生活空间</h2></div>
          <div className="life-grid">{data.life.map((scene) => <SceneCard key={scene.slug} scene={scene} spaceStatus={spaceStatuses[scene.slug]} />)}</div>
        </section>

        <section className="recent" aria-labelledby="recent-title">
          <div><p>RECENTLY VISITED</p><h2 id="recent-title">最近访问</h2></div>
          {data.recent.length > 0 ? (
            <div className="recent-links">{data.recent.map(({ scene }) => <TrackedSceneLink key={scene.slug} scene={scene}>{scene.name}</TrackedSceneLink>)}</div>
          ) : <p className="empty-state">还没有最近访问的场景</p>}
        </section>

        <Link className="manage-link" href="/settings">添加新场景 <span aria-hidden="true">→</span></Link>
      </section>
    </main>
  )
}
