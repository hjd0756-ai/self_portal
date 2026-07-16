'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Scene, Space } from '@/lib/contracts'
import { readClientResponse } from '@/lib/client-response'

type Fields = Record<string, string[]>
type SceneDraft = Omit<Scene, 'sortOrder' | 'builtIn'> & { sortOrder: string }

const emptyDraft: SceneDraft = {
  slug: '', space: 'work', name: '', subtitle: '', description: '', icon: '', accent: '#819fff',
  sortOrder: '10', enabled: true, path: '',
}

function toDraft(scene: Scene): SceneDraft {
  return {
    slug: scene.slug, space: scene.space, name: scene.name, subtitle: scene.subtitle,
    description: scene.description, icon: scene.icon, accent: scene.accent,
    sortOrder: String(scene.sortOrder), enabled: scene.enabled, path: scene.path,
  }
}

export function SceneManager({ scenes }: { scenes: Scene[] }) {
  const router = useRouter()
  const [editingSlug, setEditingSlug] = useState<string | null>(null)
  const [draft, setDraft] = useState<SceneDraft>(emptyDraft)
  const [errors, setErrors] = useState<Fields>({})
  const [confirming, setConfirming] = useState<string | null>(null)
  const editingBuiltIn = editingSlug !== null && scenes.some((scene) => scene.slug === editingSlug && scene.builtIn)

  const startCreate = () => { setEditingSlug(null); setDraft(emptyDraft); setErrors({}) }
  const startEdit = (item: Scene) => { setEditingSlug(item.slug); setDraft(toDraft(item)); setErrors({}) }
  const update = <K extends keyof SceneDraft>(key: K, value: SceneDraft[K]) => setDraft((current) => ({ ...current, [key]: value }))
  const fieldAttributes = (field: keyof SceneDraft) => ({
    id: `scene-${field}`,
    'aria-invalid': errors[field]?.length ? true : undefined,
    'aria-describedby': errors[field]?.length ? `scene-${field}-error` : undefined,
  })
  const fieldError = (field: keyof SceneDraft) => errors[field]?.length
    ? <p id={`scene-${field}-error`}>{errors[field].join(' ')}</p>
    : null

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setErrors({})
    const payload = editingBuiltIn
      ? { description: draft.description, sortOrder: Number(draft.sortOrder), enabled: draft.enabled }
      : { ...draft, sortOrder: Number(draft.sortOrder) }
    try {
      const response = await fetch(editingSlug ? `/api/scenes/${encodeURIComponent(editingSlug)}` : '/api/scenes', {
        method: editingSlug ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const result = await readClientResponse<Scene>(response)
      if (!result.ok) { setErrors(result.error.fields ?? { _root: [result.error.message ?? '场景操作失败，请重试'] }); return }
      router.refresh()
    } catch { setErrors({ _root: ['场景操作失败，请重试'] }) }
  }

  const request = async (url: string, method: 'PUT' | 'DELETE', body?: unknown) => {
    setErrors({})
    try {
      const response = await fetch(url, { method, ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) })
      const result = await readClientResponse<unknown>(response)
      if (!result.ok) { setErrors({ _root: [result.error.message ?? '场景操作失败，请重试'] }); return }
      router.refresh()
    } catch { setErrors({ _root: ['场景操作失败，请重试'] }) }
  }

  const move = (items: Scene[], index: number, direction: -1 | 1) => {
    const other = items[index + direction]
    const current = items[index]
    if (!other || !current) return
    const orderedSlugs = items.map((item) => item.slug)
    ;[orderedSlugs[index], orderedSlugs[index + direction]] = [orderedSlugs[index + direction]!, orderedSlugs[index]!]
    void request('/api/scenes', 'PUT', { orderedSlugs })
  }

  const renderList = (space: Space, title: string) => {
    const items = scenes.filter((item) => item.space === space).sort((a, b) => a.sortOrder - b.sortOrder)
    return <section aria-labelledby={`${space}-manager-title`}><h2 id={`${space}-manager-title`}>{title}</h2><ul className="scene-list">{items.map((item, index) => (
      <li key={item.slug}>
        <span>{item.name}</span>{item.builtIn ? <span className="built-in">内置</span> : null}
        <button type="button" onClick={() => startEdit(item)}>编辑 {item.name}</button>
        <button type="button" disabled={index === 0} onClick={() => move(items, index, -1)}>上移 {item.name}</button>
        <button type="button" disabled={index === items.length - 1} onClick={() => move(items, index, 1)}>下移 {item.name}</button>
        {!item.builtIn ? confirming === item.slug ? <span>确认删除？ <button type="button" onClick={() => void request(`/api/scenes/${encodeURIComponent(item.slug)}`, 'DELETE')}>确认</button> <button type="button" onClick={() => setConfirming(null)}>取消</button></span> : <button type="button" onClick={() => setConfirming(item.slug)}>删除 {item.name}</button> : null}
      </li>
    ))}</ul></section>
  }

  return (
    <div className="scene-manager">
      <button type="button" onClick={startCreate}>新建场景</button>
      <form onSubmit={save} noValidate>
        <h2>{editingSlug ? '编辑场景' : '新建场景'}</h2>
        {!editingBuiltIn ? <>
          <label htmlFor="scene-slug">场景标识符<input {...fieldAttributes('slug')} value={draft.slug} readOnly={editingSlug !== null} onChange={(e) => update('slug', e.target.value)} /></label>{fieldError('slug')}
          <label htmlFor="scene-space">所属空间<select {...fieldAttributes('space')} value={draft.space} onChange={(e) => update('space', e.target.value as Space)}><option value="work">工作</option><option value="life">生活</option></select></label>{fieldError('space')}
          <label htmlFor="scene-name">场景名称<input {...fieldAttributes('name')} value={draft.name} onChange={(e) => update('name', e.target.value)} /></label>{fieldError('name')}
          <label htmlFor="scene-subtitle">英文副标题<input {...fieldAttributes('subtitle')} value={draft.subtitle} onChange={(e) => update('subtitle', e.target.value)} /></label>{fieldError('subtitle')}
        </> : null}
        <label htmlFor="scene-description">场景说明<textarea {...fieldAttributes('description')} value={draft.description} onChange={(e) => update('description', e.target.value)} /></label>{fieldError('description')}
        {!editingBuiltIn ? <>
          <label htmlFor="scene-icon">场景图标<input {...fieldAttributes('icon')} value={draft.icon} onChange={(e) => update('icon', e.target.value)} /></label>{fieldError('icon')}
          <label htmlFor="scene-accent">强调色<input {...fieldAttributes('accent')} value={draft.accent} onChange={(e) => update('accent', e.target.value)} /></label>{fieldError('accent')}
        </> : null}
        <label htmlFor="scene-sortOrder">排序<input {...fieldAttributes('sortOrder')} type="number" value={draft.sortOrder} onChange={(e) => update('sortOrder', e.target.value)} /></label>{fieldError('sortOrder')}
        {!editingBuiltIn ? <><label htmlFor="scene-path">场景路径<input {...fieldAttributes('path')} value={draft.path} onChange={(e) => update('path', e.target.value)} /></label>{fieldError('path')}</> : null}
        <label htmlFor="scene-enabled"><input {...fieldAttributes('enabled')} type="checkbox" checked={draft.enabled} onChange={(e) => update('enabled', e.target.checked)} />启用</label>{fieldError('enabled')}
        {errors._root?.length ? <div role="alert" aria-live="polite">{errors._root.join(' ')}</div> : null}
        <button type="submit">保存场景</button>
      </form>
      {renderList('work', '工作空间')}
      {renderList('life', '生活空间')}
    </div>
  )
}
