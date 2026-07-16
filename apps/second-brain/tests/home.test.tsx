import { render, screen } from '@testing-library/react'

import HomePage from '@/app/home/page'

describe('Second Brain home', () => {
  it('renders the minimal construction shell without fabricated counts', () => {
    render(<HomePage />)

    expect(screen.getByRole('heading', { level: 1, name: '我的第二大脑' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '这个空间正在建设' })).toBeInTheDocument()
    expect(screen.queryByText(/\d+\s*(条|篇|个)/)).not.toBeInTheDocument()
  })
})
