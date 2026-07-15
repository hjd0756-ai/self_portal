import { render, screen } from '@testing-library/react'
import Home from '@/app/page'

it('introduces the personal portal', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { name: '所有重要的生活场景，从这里开始。' })).toBeInTheDocument()
})
