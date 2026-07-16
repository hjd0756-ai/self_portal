import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { checkSpaceHealth, redirect } = vi.hoisted(() => ({
  checkSpaceHealth: vi.fn(),
  redirect: vi.fn((destination: string) => { throw new Error(`redirect:${destination}`) }),
}))

vi.mock('@/spaces/health', () => ({ checkSpaceHealth }))
vi.mock('next/navigation', () => ({ redirect }))

import SpaceLauncher from '@/app/spaces/[spaceId]/page'

describe('space launcher', () => {
  beforeEach(() => vi.clearAllMocks())

  it('redirects an available Second Brain to its home route', async () => {
    checkSpaceHealth.mockResolvedValue('ready')
    await expect(SpaceLauncher({ params: Promise.resolve({ spaceId: 'second-brain' }) }))
      .rejects.toThrow('redirect:/spaces/second-brain/home')
  })

  it('renders the approved offline state and actions', async () => {
    checkSpaceHealth.mockResolvedValue('offline')
    render(await SpaceLauncher({ params: Promise.resolve({ spaceId: 'second-brain' }) }))

    expect(screen.getByRole('heading', { name: '空间尚未启动' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '检查空间状态' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回门户' })).toHaveAttribute('href', '/')
  })

  it('renders an incompatible state without pretending the space is offline', async () => {
    checkSpaceHealth.mockResolvedValue('incompatible')
    render(await SpaceLauncher({ params: Promise.resolve({ spaceId: 'second-brain' }) }))
    expect(screen.getByRole('heading', { name: '空间版本暂不兼容' })).toBeInTheDocument()
  })

  it('renders an unknown space with portal and settings links and no health request', async () => {
    render(await SpaceLauncher({ params: Promise.resolve({ spaceId: 'missing' }) }))
    expect(screen.getByRole('heading', { name: '这个空间还不存在' })).toBeInTheDocument()
    expect(screen.getByText('门户中没有找到这个空间的注册信息。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回门户' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: '场景设置' })).toHaveAttribute('href', '/settings')
    expect(checkSpaceHealth).not.toHaveBeenCalled()
  })
})
