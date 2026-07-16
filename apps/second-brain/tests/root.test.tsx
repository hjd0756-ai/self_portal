const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
}))

import SecondBrainRoot from '@/app/page'
import nextConfig from '../next.config'

describe('Second Brain root', () => {
  it('combines the fixed base path with the internal redirect into the public home location', () => {
    SecondBrainRoot()

    expect(nextConfig.basePath).toBe('/spaces/second-brain')
    expect(redirectMock).toHaveBeenCalledWith('/home')

    const internalLocation = redirectMock.mock.lastCall?.[0]
    expect(`${nextConfig.basePath}${internalLocation}`).toBe('/spaces/second-brain/home')
  })
})
