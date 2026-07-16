import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { CSSProperties } from 'react'
import { RecentVisitTracker } from '@/components/recent-visit-tracker'
import { NotFoundError } from '@/lib/errors'
import { portalService } from '@/lib/portal'
import { sceneSchema } from '@/lib/validation'

export default async function ScenePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  let scene

  try {
    scene = sceneSchema.parse(portalService.getScene(slug))
  } catch (error) {
    if (error instanceof NotFoundError) notFound()
    throw error
  }

  return (
    <main
      className="portal-shell settings-page"
      data-testid="scene-placeholder"
      style={{ '--scene-accent': scene.accent } as CSSProperties}
    >
      <RecentVisitTracker sceneSlug={scene.slug} />
      <header>
        <p>{scene.space === 'work' ? '工作空间' : '生活空间'}</p>
        <h1>{scene.name}</h1>
      </header>
      <section className="focus-card" aria-labelledby="placeholder-title">
        <p className="scene-card__subtitle">{scene.subtitle}</p>
        <h2 id="placeholder-title">这个空间即将建设</h2>
        <p>{scene.description}</p>
        <Link className="manage-link" href="/">返回门户</Link>
      </section>
    </main>
  )
}
