'use client'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="portal-shell settings-page">
      <header>
        <p>SCENE ERROR</p>
        <h1>场景暂时无法打开</h1>
      </header>
      <div className="error-state">
        <p>请稍后重试，或返回门户继续浏览其他场景。</p>
        <button type="button" onClick={reset}>重试</button>
      </div>
    </main>
  )
}
