import { render, screen } from '@testing-library/react'
import Home from '@/app/page'

it('introduces the personal portal', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { name: '鎵€鏈夐噸瑕佺殑鐢熸椿鍦烘櫙锛屼粠杩欓噷寮€濮嬨€?' })).toBeInTheDocument()
})
