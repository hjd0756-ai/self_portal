import { render, screen, within } from '@testing-library/react'

import HomePage from '@/app/home/page'

describe('Second Brain home', () => {
  it('renders the honest scope and portal return link', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { level: 1, name: '我的第二大脑' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '这个空间正在建设' })).toBeInTheDocument()
    expect(
      screen.getByText('未来，这里将用于整理工作、学习、生活与 AI 记忆。当前不提供内容浏览或编辑功能。'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回门户' })).toHaveAttribute(
      'href',
      'http://127.0.0.1:3100',
    )
  })

  it('keeps the visible main content limited to the approved construction shell', () => {
    render(<HomePage />)

    const main = screen.getByRole('main')
    const approvedCopy = [
      '我的第二大脑',
      '这个空间正在建设',
      '未来，这里将用于整理工作、学习、生活与 AI 记忆。当前不提供内容浏览或编辑功能。',
      '返回门户',
    ].join('')

    expect(main.textContent?.replace(/\s+/g, '')).toBe(approvedCopy.replace(/\s+/g, ''))
    expect(within(main).queryByRole('button')).not.toBeInTheDocument()
    expect(main.querySelector('input, textarea, select, [role="tab"], [role="grid"], [contenteditable="true"]')).toBeNull()
    expect(main.querySelectorAll('section')).toHaveLength(1)
  })

  it('does not render fabricated counts', () => {
    render(<HomePage />)

    expect(screen.queryByText(/\d+\s*(条|篇|个)/)).not.toBeInTheDocument()
  })
})
