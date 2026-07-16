'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import type { Scene } from '@/lib/contracts'
import { readClientResponse } from '@/lib/client-response'
import { navigateToScene } from '@/lib/navigate-to-scene'
import { isSafeInternalPath } from '@/lib/safe-internal-path'

export function SceneSearch() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const requestIdRef = useRef(0)
  const openRef = useRef(false)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Scene[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [completedQuery, setCompletedQuery] = useState('')
  const [searchError, setSearchError] = useState('')

  const openDialog = () => {
    if (openRef.current) {
      inputRef.current?.focus()
      return
    }
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    openRef.current = true
    setOpen(true)
  }

  const closeDialog = () => {
    openRef.current = false
    setOpen(false)
    openerRef.current?.focus()
  }

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openDialog()
      }
      if (event.key === 'Escape' && openRef.current) closeDialog()
    }
    window.addEventListener('keydown', onShortcut)
    return () => {
      window.removeEventListener('keydown', onShortcut)
      if (openRef.current) openerRef.current?.focus()
    }
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) return
    const requestId = requestIdRef.current
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal })
        const result = await readClientResponse<Scene[]>(response)
        if (requestId !== requestIdRef.current) return
        if (!result.ok || !Array.isArray(result.data)) { setSearchError('搜索暂时不可用，请重试'); return }
        setResults(result.data)
        setCompletedQuery(trimmed)
      } catch (error) {
        if (requestId === requestIdRef.current && !(error instanceof DOMException && error.name === 'AbortError')) setSearchError('搜索暂时不可用，请重试')
      }
    }, 150)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const changeQuery = (value: string) => {
    requestIdRef.current += 1
    setQuery(value)
    setResults([])
    setActiveIndex(0)
    setCompletedQuery('')
    setSearchError('')
  }

  const navigate = (scene: Scene) => {
    if (!isSafeInternalPath(scene.path)) return
    closeDialog()
    void navigateToScene(router, scene)
  }

  const containFocus = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>('input, button, a[href], select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])].filter((element) => !element.hasAttribute('disabled'))
    if (!focusable.length) return
    const first = focusable[0]!
    const last = focusable[focusable.length - 1]!
    if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    }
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
      <a className="header-link header-button" href="/search" aria-label="搜索场景" onClick={(event) => { event.preventDefault(); openDialog() }}>搜索</a>
      {open ? (
        <div data-testid="search-backdrop" className="search-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog() }}>
          <section ref={dialogRef} className="search-dialog" role="dialog" aria-modal="true" aria-label="搜索场景" onKeyDown={containFocus}>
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
            {searchError ? <p className="search-empty" role="alert">{searchError}</p> : null}
            <button className="search-close" type="button" aria-label="关闭搜索" onClick={closeDialog}>关闭</button>
          </section>
        </div>
      ) : null}
    </>
  )
}
