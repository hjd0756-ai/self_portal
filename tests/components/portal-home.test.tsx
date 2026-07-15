import { render, screen } from '@testing-library/react'
import { metadata } from '@/app/layout'
import Home from '@/app/page'

it('introduces the personal portal', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { name: '所有重要的生活场景，从这里开始。' })).toBeInTheDocument()
})

it('names the portal in metadata', () => {
  expect(metadata.title).toBe('NEBULA · 我的门户')
})
