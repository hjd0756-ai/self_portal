import type { HomeData } from '@/services/portal-service'

export function FocusCard({ focus }: { focus: HomeData['focus'] }) {
  return (
    <aside className="focus-card" aria-labelledby="focus-title">
      <div className="focus-card__meta">
        <span>当前焦点</span>
        <span>FOCUS</span>
      </div>
      {focus ? (
        <>
          <h2 id="focus-title">{focus.scene.name}</h2>
          <p>{focus.nextStep}</p>
        </>
      ) : (
        <>
          <h2 id="focus-title">还没有设置当前焦点</h2>
          <p>从一个场景开始，写下清晰的下一步。</p>
        </>
      )}
      <div
        className="focus-card__line"
        data-testid="focus-accent"
        data-state={focus ? 'active' : 'empty'}
        aria-hidden="true"
      />
    </aside>
  )
}
