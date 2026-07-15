'use client'

import { useEffect } from 'react'

export function RecentVisitTracker({ sceneSlug }: { sceneSlug: string }) {
  useEffect(() => {
    void fetch('/api/recent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sceneSlug }),
    }).catch(() => undefined)
  }, [sceneSlug])

  return null
}
