'use client'

import { useEffect, useRef } from 'react'

export function RecentVisitTracker({ sceneSlug }: { sceneSlug: string }) {
  const hasPosted = useRef(false)

  useEffect(() => {
    if (hasPosted.current) return
    hasPosted.current = true

    void fetch('/api/recent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sceneSlug }),
    }).catch(() => undefined)
  }, [sceneSlug])

  return null
}
