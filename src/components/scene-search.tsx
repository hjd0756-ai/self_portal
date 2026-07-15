'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { Scene } from '@/lib/contracts'

export function SceneSearch() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Scene[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [completedQuery, setCompletedQuery] = useState('')

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal })
        const body = await response.json() as { data?: Scene[] }
        if (!response.ok) return
        setResults(body.data ?? [])
        setCompletedQuery(trimmed)
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setCompletedQuery(trimmed)
      }
    }, 150)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const changeQuery = (value: string) => {
    setQuery(value)
    setResults([])
    setActiveIndex(0)
    setCompletedQuery('')
  }

  const navigate = (scene: Scene) => {
    if (!scene.path.startsWith('/') || scene.path.startsWith('//')) return
    setOpen(false)
    router.push(scene.path)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((current) => results.length ? (current + 1) % results.length : 0)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((current) => results.length ? (current - 1 + results.length) % results.length : 0)
    } else if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault()
      navigate(results[activeIndex])
    }
  }

  return (
    <>
      <a className="header-link header-button" href="/search" aria-label="搜索场景" onClick={(event) => { event.preventDefault(); setOpen(true) }}>搜索</a>
      {open ? (
        <div className="search-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
          <section className="search-dialog" role="dialog" aria-modal="true" aria-label="搜索场景">
            <label htmlFor="scene-search">搜索场景</label>
            <input
              ref={inputRef}
              id="scene-search"
              role="combobox"
              aria-label="搜索场景"
              aria-controls="scene-search-results"
              aria-expanded={results.length > 0}
              aria-activedescendant={results.length ? `scene-search-option-${activeIndex}` : undefined}
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="输入场景名称或说明"
            />
            <div id="scene-search-results" role="listbox" aria-label="搜索结果">
              {results.map((scene, index) => (
                <button
                  id={`scene-search-option-${index}`}
                  key={scene.slug}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => navigate(scene)}
                >{scene.name}</button>
              ))}
            </div>
            {completedQuery && results.length === 0 ? <p className="search-empty">没有找到场景。<Link href="/settings">前往场景设置</Link></p> : null}
          </section>
        </div>
      ) : null}
    </>
  )
}
