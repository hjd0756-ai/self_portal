const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}))

import SecondBrainRoot from '@/app/page'

describe('Second Brain root', () => {
  it('redirects within the configured base path', () => {
    SecondBrainRoot()

    expect(redirectMock).toHaveBeenCalledWith('/home')
  })
})
