import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PortalHeader } from '@/components/portal-header'
import { SceneManager } from '@/components/scene-manager'
import { FocusCard } from '@/components/focus-card'
import type { Scene } from '@/lib/contracts'

const push = vi.fn()
const refresh = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh }),
}))

const scene = (overrides: Partial<Scene> = {}): Scene => ({
  slug: 'reading',
  space: 'life',
  name: '读书',
  subtitle: 'READING',
  description: '进入阅读空间',
  icon: 'book',
  accent: '#819fff',
  sortOrder: 10,
  enabled: true,
  path: '/scenes/reading',
  builtIn: true,
  ...overrides,
})

beforeEach(() => {
  push.mockReset()
  refresh.mockReset()
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('scene search', () => {
  it('opens with Cmd/Ctrl+K and closes with Escape', () => {
    render(<PortalHeader />)
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('dialog', { name: '搜索场景' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '搜索场景' })).not.toBeInTheDocument()
  })

  it('debounces non-empty searches by 150ms and never requests an empty query', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: [] })))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    const input = screen.getByRole('combobox', { name: '搜索场景' })
    fireEvent.change(input, { target: { value: '   ' } })
    await act(() => vi.advanceTimersByTimeAsync(200))
    expect(fetchMock).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: ' 读书 ' } })
    await act(() => vi.advanceTimersByTimeAsync(149))
    expect(fetchMock).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(fetchMock).toHaveBeenCalledWith('/api/search?q=%E8%AF%BB%E4%B9%A6', expect.any(Object))
  })

  it('uses arrows to choose an option and Enter to navigate to its internal path', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: [
      scene(),
      scene({ slug: 'fitness', name: '健身', path: '/scenes/fitness' }),
    ] })))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    const input = screen.getByRole('combobox', { name: '搜索场景' })
    fireEvent.change(input, { target: { value: '场景' } })
    await waitFor(() => expect(screen.getByRole('option', { name: '读书' })).toBeInTheDocument(), { timeout: 500 })
    expect(input).toHaveAttribute('aria-activedescendant', 'scene-search-option-0')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveAttribute('aria-activedescendant', 'scene-search-option-1')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveAttribute('aria-activedescendant', 'scene-search-option-0')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(push).toHaveBeenCalledWith('/scenes/fitness')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('links to settings when a completed search has no results', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: [] })))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '不存在' } })
    expect(await screen.findByRole('link', { name: '前往场景设置' })).toHaveAttribute('href', '/settings')
  })
})

describe('scene manager', () => {
  it('retains submitted values and displays field errors after a 400 response', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({
      error: { code: 'VALIDATION_ERROR', message: '场景数据无效', fields: { slug: ['场景标识符格式无效'], name: ['场景名称不能为空'] } },
    }), { status: 400 }))
    render(<SceneManager scenes={[scene()]} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '新建场景' }))
    await user.type(screen.getByLabelText('场景标识符'), 'Bad Slug')
    await user.type(screen.getByLabelText('场景说明'), '我的说明')
    await user.type(screen.getByLabelText('场景图标'), 'star')
    await user.type(screen.getByLabelText('场景路径'), '/scenes/custom')
    await user.click(screen.getByRole('button', { name: '保存场景' }))
    expect(await screen.findByText('场景标识符格式无效')).toBeInTheDocument()
    expect(screen.getByText('场景名称不能为空')).toBeInTheDocument()
    expect(screen.getByLabelText('场景标识符')).toHaveValue('Bad Slug')
    expect(screen.getByLabelText('场景说明')).toHaveValue('我的说明')
    expect(refresh).not.toHaveBeenCalled()
  })
})

describe('focus editor', () => {
  it('saves a selected scene and next step, then refreshes', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: { sceneSlug: 'reading', nextStep: '读完一章' } })))
    render(<FocusCard focus={null} scenes={[scene()]} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '编辑当前焦点' }))
    await user.selectOptions(screen.getByLabelText('焦点场景'), 'reading')
    await user.type(screen.getByLabelText('下一步'), '读完一章')
    await user.click(screen.getByRole('button', { name: '保存焦点' }))
    expect(fetch).toHaveBeenCalledWith('/api/focus', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ sceneSlug: 'reading', nextStep: '读完一章' }) }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('clears an existing focus and refreshes', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: null })))
    render(<FocusCard focus={{ sceneSlug: 'reading', nextStep: '读完一章', scene: scene() }} scenes={[scene()]} />)
    await userEvent.click(screen.getByRole('button', { name: '清除焦点' }))
    expect(fetch).toHaveBeenCalledWith('/api/focus', expect.objectContaining({ method: 'DELETE' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
