import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isPlainSameContextNavigation, TrackedSceneLink } from '@/components/tracked-scene-link'

const push = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}))

const scene = { slug: 'reading', path: '/scenes/reading' }

beforeEach(() => {
  push.mockReset()
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('waits for the recent visit write before navigating', async () => {
  let resolveRequest!: (response: Response) => void
  vi.mocked(fetch).mockImplementation(() => new Promise((resolve) => { resolveRequest = resolve }))
  render(<TrackedSceneLink scene={scene}>读书</TrackedSceneLink>)

  await userEvent.click(screen.getByRole('link', { name: '读书' }))

  expect(fetch).toHaveBeenCalledWith('/api/recent', expect.objectContaining({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sceneSlug: 'reading' }),
  }))
  expect(push).not.toHaveBeenCalled()

  resolveRequest(new Response(JSON.stringify({ data: [] })))
  await waitFor(() => expect(push).toHaveBeenCalledWith('/scenes/reading'))
})

it('tracks keyboard activation', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: [] })))
  render(<TrackedSceneLink scene={scene}>读书</TrackedSceneLink>)
  const link = screen.getByRole('link', { name: '读书' })

  link.focus()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(push).toHaveBeenCalledWith('/scenes/reading'))
})

it('keeps independent-space links as native navigation boundaries', () => {
  render(<TrackedSceneLink scene={{ slug: 'second-brain', path: '/spaces/second-brain' }} nativeNavigation>我的第二大脑</TrackedSceneLink>)

  const link = screen.getByRole('link', { name: '我的第二大脑' })
  expect(link).toHaveAttribute('href', '/spaces/second-brain')
  expect(fireEvent.click(link)).toBe(true)
  expect(fetch).not.toHaveBeenCalled()
  expect(push).not.toHaveBeenCalled()
})

it('leaves modified clicks and new-tab links to native navigation', () => {
  const plainClick = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }

  expect(isPlainSameContextNavigation({ ...plainClick, ctrlKey: true }, undefined, undefined)).toBe(false)
  expect(isPlainSameContextNavigation(plainClick, '_blank', undefined)).toBe(false)
  expect(isPlainSameContextNavigation(plainClick, undefined, true)).toBe(false)
  expect(isPlainSameContextNavigation(plainClick, undefined, undefined)).toBe(true)
})

it('still navigates after an API failure', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response('', { status: 500 }))
  render(<TrackedSceneLink scene={scene}>读书</TrackedSceneLink>)

  await userEvent.click(screen.getByRole('link', { name: '读书' }))

  await waitFor(() => expect(push).toHaveBeenCalledWith('/scenes/reading'))
})

it('aborts a hung request and navigates after the configured timeout', async () => {
  vi.useFakeTimers()
  vi.mocked(fetch).mockImplementation(() => new Promise(() => undefined))
  render(<TrackedSceneLink scene={scene} timeoutMs={25}>读书</TrackedSceneLink>)

  fireEvent.click(screen.getByRole('link', { name: '读书' }))
  expect(push).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTimeAsync(25))

  expect(push).toHaveBeenCalledWith('/scenes/reading')
})
