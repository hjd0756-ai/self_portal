import type { Scene } from '@/lib/contracts'
import type { SpaceStatus } from '@/spaces/health'
import { TrackedSceneLink } from './tracked-scene-link'

function SceneIcon({ name }: { name: string }) {
  if (name === 'book') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h11a3 3 0 0 1 3 3v12H7a2 2 0 0 1-2-2v-13Zm2 0v13h12M9 8h6M9 11h6" /></svg>
  }
  if (name === 'spark') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /></svg>
  }
  if (name === 'briefcase') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v11H4V8Zm5 0V5h6v3M4 12h16" /></svg>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M10 7h7v7" /></svg>
}

export function SceneCard({ scene, variant = 'life', spaceStatus }: { scene: Scene; variant?: 'work' | 'life'; spaceStatus?: SpaceStatus }) {
  const isSecondBrain = scene.slug === 'second-brain'
  return (
    <TrackedSceneLink
      scene={scene}
      className={`scene-card scene-card--${variant}`}
      aria-label={`进入场景：${scene.name}`}
      style={{ '--scene-accent': scene.accent } as React.CSSProperties}
      data-space-status={spaceStatus}
      nativeNavigation={isSecondBrain}
    >
      <span className="scene-card__icon"><SceneIcon name={scene.icon} /></span>
      <span className="scene-card__subtitle">{scene.subtitle}</span>
      {isSecondBrain ? <span className="scene-card__badge">首个建设空间 · 独立应用</span> : null}
      <strong>{scene.name}</strong>
      <span className="scene-card__description">{scene.description}</span>
      <span className="scene-card__cta">{isSecondBrain ? '进入第二大脑' : '进入场景'} <span aria-hidden="true">→</span></span>
    </TrackedSceneLink>
  )
}
