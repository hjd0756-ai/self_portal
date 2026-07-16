'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ComponentProps, MouseEvent } from 'react'
import type { Scene } from '@/lib/contracts'
import { navigateToScene, recentVisitTimeoutMs } from '@/lib/navigate-to-scene'

type TrackedSceneLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & {
  scene: Pick<Scene, 'slug' | 'path'>
  timeoutMs?: number
  nativeNavigation?: boolean
}

export function isPlainSameContextNavigation(event: Pick<MouseEvent<HTMLAnchorElement>, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>, target: string | undefined, download: string | boolean | undefined) {
  return event.button === 0
    && !event.metaKey
    && !event.ctrlKey
    && !event.shiftKey
    && !event.altKey
    && (!target || target === '_self')
    && download === undefined
}

export function TrackedSceneLink({ scene, timeoutMs = recentVisitTimeoutMs, nativeNavigation = false, onClick, target, download, ...props }: TrackedSceneLinkProps) {
  const router = useRouter()

  if (nativeNavigation) {
    return <a {...props} href={scene.path} target={target} download={download} onClick={onClick} />
  }

  return (
    <Link
      {...props}
      href={scene.path}
      target={target}
      download={download}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || !isPlainSameContextNavigation(event, target, download)) return
        event.preventDefault()
        void navigateToScene(router, scene, timeoutMs)
      }}
    />
  )
}
