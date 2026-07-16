import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getScene, recordVisit, requestHeaders, notFound } = vi.hoisted(() => ({
  getScene: vi.fn(),
  recordVisit: vi.fn(),
  requestHeaders: vi.fn(),
  notFound: vi.fn(() => { throw new Error('NEXT_HTTP_ERROR_FALLBACK;404') }),
}))

vi.mock('@/lib/portal', () => ({ portalService: { getScene, recordVisit } }))
vi.mock('next/headers', () => ({ headers: requestHeaders }))
vi.mock('next/navigation', () => ({ notFound }))

import ScenePage from '@/app/scenes/[slug]/page'
import NotFound from '@/app/not-found'
import ErrorPage from '@/app/error'
import { NotFoundError } from '@/lib/errors'

const scene = {
  slug: 'reading',
  space: 'life' as const,
  name: '读书',
  subtitle: 'READING',
  description: '管理想读、在读与读完的书。',
  icon: 'book',
  accent: '#c29fff',
  sortOrder: 20,
  enabled: true,
  path: '/scenes/reading',
  builtIn: true,
}

describe('scene placeholder page', () => {
  beforeEach(() => {
    getScene.mockReset()
    recordVisit.mockReset()
    requestHeaders.mockReset()
    requestHeaders.mockResolvedValue(new Headers())
    notFound.mockClear()
  })

  it('shows the valid scene context and placeholder message', async () => {
    getScene.mockReturnValue(scene)

    render(await ScenePage({ params: Promise.resolve({ slug: 'reading' }) }))

    expect(getScene).toHaveBeenCalledWith('reading')
    expect(recordVisit).toHaveBeenCalledWith('reading')
    expect(screen.getByRole('heading', { name: '读书' })).toBeInTheDocument()
    expect(screen.getByText('生活空间')).toBeInTheDocument()
    expect(screen.getByText(scene.description)).toBeInTheDocument()
    expect(screen.getByText('这个空间即将建设')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回门户' })).toHaveAttribute('href', '/')
    expect(screen.getByTestId('scene-placeholder')).toHaveStyle({ '--scene-accent': '#c29fff' })
  })

  it('routes an unknown scene to a scene-aware not-found page', async () => {
    getScene.mockImplementation(() => { throw new NotFoundError('missing') })

    await expect(ScenePage({ params: Promise.resolve({ slug: 'missing' }) })).rejects.toThrow('404')
    expect(notFound).toHaveBeenCalledOnce()
    expect(recordVisit).not.toHaveBeenCalled()

    render(<NotFound />)
    expect(screen.getByText('这个场景还不存在')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '前往场景设置' })).toHaveAttribute('href', '/settings')
  })

  it.each([
    ['router prefetch 1', { 'next-router-prefetch': '1' }],
    ['router prefetch 2', { 'next-router-prefetch': '2' }],
    ['purpose prefetch', { purpose: 'prefetch' }],
  ])('does not record a %s request as visited', async (_name, values) => {
    getScene.mockReturnValue(scene)
    requestHeaders.mockResolvedValue(new Headers(values))

    await ScenePage({ params: Promise.resolve({ slug: 'reading' }) })

    expect(recordVisit).not.toHaveBeenCalled()
  })
})

it('offers a retry when a scene fails to load', () => {
  const reset = vi.fn()
  render(<ErrorPage error={new Error('database unavailable')} reset={reset} />)

  expect(screen.getByText('场景暂时无法打开')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '重试' }))
  expect(reset).toHaveBeenCalledOnce()
})
