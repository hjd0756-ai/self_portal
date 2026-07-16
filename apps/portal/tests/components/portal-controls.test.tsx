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
    let resolveRecent!: (response: Response) => void
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: [
        scene(),
        scene({ slug: 'fitness', name: '健身', path: '/scenes/fitness' }),
      ] })))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveRecent = resolve }))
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
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/recent', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ sceneSlug: 'fitness' }),
    })))
    expect(push).not.toHaveBeenCalled()
    resolveRecent(new Response(JSON.stringify({ data: [] })))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/scenes/fitness'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not navigate to a search result whose backslash path resolves outside the origin', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: [scene({ path: '/\\evil.example/path' })] })))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    const input = screen.getByRole('combobox', { name: '搜索场景' })
    fireEvent.change(input, { target: { value: '读书' } })
    await waitFor(() => expect(screen.getByRole('option', { name: '读书' })).toBeInTheDocument())
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(push).not.toHaveBeenCalled()
  })

  it('links to settings when a completed search has no results', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: [] })))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '不存在' } })
    expect(await screen.findByRole('link', { name: '前往场景设置' })).toHaveAttribute('href', '/settings')
  })

  it('contains Tab focus and restores the opener focus after Escape and backdrop close', async () => {
    render(<PortalHeader />)
    const opener = screen.getByRole('link', { name: '搜索场景' })
    opener.focus()
    fireEvent.click(opener)
    const input = screen.getByRole('combobox')
    expect(input).toHaveFocus()
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: '关闭搜索' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('button', { name: '关闭搜索' }), { key: 'Tab' })
    expect(input).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(opener).toHaveFocus()
    fireEvent.click(opener)
    fireEvent.mouseDown(screen.getByTestId('search-backdrop'))
    expect(opener).toHaveFocus()
    fireEvent.click(opener)
    fireEvent.click(screen.getByRole('button', { name: '关闭搜索' }))
    expect(opener).toHaveFocus()
  })

  it('keeps the original opener when the search shortcut is repeated while open', () => {
    render(<PortalHeader />)
    const opener = screen.getByRole('link', { name: '搜索场景' })
    opener.focus()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('combobox')).toHaveFocus()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(opener).toHaveFocus()
  })

  it('ignores a late stale response even when fetch ignores the aborted signal', async () => {
    let resolveOld!: (response: Response) => void
    let resolveNew!: (response: Response) => void
    vi.mocked(fetch)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveNew = resolve }))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: '旧' } })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    fireEvent.change(input, { target: { value: '新' } })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    resolveNew(new Response(JSON.stringify({ data: [scene({ slug: 'new', name: '新结果' })] })))
    expect(await screen.findByRole('option', { name: '新结果' })).toBeInTheDocument()
    resolveOld(new Response(JSON.stringify({ data: [scene({ slug: 'old', name: '旧结果' })] })))
    await act(async () => undefined)
    expect(screen.queryByRole('option', { name: '旧结果' })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: '新结果' })).toBeInTheDocument()
  })

  it('shows a stable request error instead of the genuine zero-results state for invalid responses', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('<html>bad gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } }))
    render(<PortalHeader />)
    fireEvent.click(screen.getByRole('link', { name: '搜索场景' }))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '读书' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('搜索暂时不可用，请重试')
    expect(screen.queryByText(/没有找到场景/)).not.toBeInTheDocument()
  })
})

describe('scene manager', () => {
  it('offers only server-approved fields when editing a built-in scene', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ data: scene() })))
    render(<SceneManager scenes={[scene()]} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '编辑 读书' }))
    for (const label of ['场景标识符', '所属空间', '场景名称', '英文副标题', '场景图标', '强调色', '场景路径']) {
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument()
    }
    expect(screen.getByLabelText('场景说明')).toBeEnabled()
    expect(screen.getByLabelText('排序')).toBeEnabled()
    expect(screen.getByLabelText('启用')).toBeEnabled()
    await user.clear(screen.getByLabelText('场景说明'))
    await user.type(screen.getByLabelText('场景说明'), '允许修改')
    await user.click(screen.getByRole('button', { name: '保存场景' }))
    expect(fetch).toHaveBeenCalledWith('/api/scenes/reading', expect.objectContaining({
      method: 'PUT', body: JSON.stringify({ description: '允许修改', sortOrder: 10, enabled: true }),
    }))
  })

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
    const slug = screen.getByLabelText('场景标识符')
    const name = screen.getByLabelText('场景名称')
    expect(slug).toHaveValue('Bad Slug')
    expect(slug).toHaveAttribute('aria-invalid', 'true')
    expect(slug).toHaveAttribute('aria-describedby', 'scene-slug-error')
    expect(screen.getByText('场景标识符格式无效')).toHaveAttribute('id', 'scene-slug-error')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAttribute('aria-describedby', 'scene-name-error')
    expect(screen.getByText('场景名称不能为空')).toHaveAttribute('id', 'scene-name-error')
    expect(screen.getByLabelText('场景说明')).toHaveValue('我的说明')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('sends one atomic reorder request, refreshes once on success, and reports invalid failure bodies', async () => {
    const scenes = [scene({ slug: 'one', name: '一', sortOrder: 10 }), scene({ slug: 'two', name: '二', sortOrder: 20 })]
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ data: [...scenes].reverse() })))
    render(<SceneManager scenes={scenes} />)
    await userEvent.click(screen.getByRole('button', { name: '上移 二' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/scenes', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ orderedSlugs: ['two', 'one'] }) }))

    refresh.mockReset()
    vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 500 }))
    await userEvent.click(screen.getByRole('button', { name: '上移 二' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('场景操作失败，请重试')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('preserves scene form input when an error response contains invalid JSON', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('<html>error</html>', { status: 500 }))
    render(<SceneManager scenes={[scene()]} />)
    await userEvent.type(screen.getByLabelText('场景标识符'), 'custom')
    await userEvent.click(screen.getByRole('button', { name: '保存场景' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('场景操作失败，请重试')
    expect(screen.getByLabelText('场景标识符')).toHaveValue('custom')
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

  it('keeps focus input and shows a stable message for an invalid error response', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response('<html>error</html>', { status: 500 }))
    render(<FocusCard focus={null} scenes={[scene()]} />)
    await userEvent.click(screen.getByRole('button', { name: '编辑当前焦点' }))
    await userEvent.type(screen.getByLabelText('下一步'), '继续阅读')
    await userEvent.click(screen.getByRole('button', { name: '保存焦点' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('焦点操作失败，请重试')
    expect(screen.getByLabelText('下一步')).toHaveValue('继续阅读')
    expect(refresh).not.toHaveBeenCalled()
  })
})
