import { GET } from '@/app/api/health/route'

describe('GET /api/health', () => {
  it('returns the shared ready health contract', async () => {
    const response = GET()

    await expect(response.json()).resolves.toEqual({
      protocolVersion: 1,
      spaceId: 'second-brain',
      status: 'ready',
    })
  })
})
