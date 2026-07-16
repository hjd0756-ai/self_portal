'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Scene } from '@/lib/contracts'
import { readClientResponse } from '@/lib/client-response'
import type { HomeData } from '@/services/portal-service'

export function FocusCard({ focus, scenes = [] }: { focus: HomeData['focus']; scenes?: Scene[] }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [sceneSlug, setSceneSlug] = useState(focus?.sceneSlug ?? scenes[0]?.slug ?? '')
  const [nextStep, setNextStep] = useState(focus?.nextStep ?? '')
  const [error, setError] = useState('')

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      const response = await fetch('/api/focus', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sceneSlug, nextStep }) })
      const result = await readClientResponse(response)
      if (!result.ok) { setError(result.error.message ?? '焦点操作失败，请重试'); return }
      setEditing(false)
      router.refresh()
    } catch { setError('焦点操作失败，请重试') }
  }

  const clear = async () => {
    setError('')
    try {
      const response = await fetch('/api/focus', { method: 'DELETE' })
      const result = await readClientResponse(response)
      if (!result.ok) { setError(result.error.message ?? '焦点操作失败，请重试'); return }
      router.refresh()
    } catch { setError('焦点操作失败，请重试') }
  }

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
      {editing ? (
        <form className="focus-form" onSubmit={save}>
          <label>焦点场景<select value={sceneSlug} onChange={(event) => setSceneSlug(event.target.value)}>{scenes.map((scene) => <option key={scene.slug} value={scene.slug}>{scene.name}</option>)}</select></label>
          <label>下一步<input value={nextStep} onChange={(event) => setNextStep(event.target.value)} /></label>
          {error ? <p role="alert">{error}</p> : null}
          <button type="submit">保存焦点</button><button type="button" onClick={() => setEditing(false)}>取消</button>
        </form>
      ) : <button className="focus-action" type="button" onClick={() => setEditing(true)}>编辑当前焦点</button>}
      {focus ? <button className="focus-action" type="button" onClick={() => void clear()}>清除焦点</button> : null}
      {!editing && error ? <p role="alert">{error}</p> : null}
      <div
        className="focus-card__line"
        data-testid="focus-accent"
        data-state={focus ? 'active' : 'empty'}
        aria-hidden="true"
      />
    </aside>
  )
}
