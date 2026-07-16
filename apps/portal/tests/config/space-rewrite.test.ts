import nextConfig from '../../next.config'

it('proxies only the registered Second Brain fallback with a normalized destination', async () => {
  const rewrites = await nextConfig.rewrites?.()
  expect(rewrites).toEqual({
    beforeFiles: [],
    afterFiles: [],
    fallback: [{
      source: '/spaces/second-brain/:path*',
      destination: 'http://127.0.0.1:3201/spaces/second-brain/:path*',
    }],
  })
  expect(JSON.stringify(rewrites)).not.toContain('/spaces/:spaceId')
  expect(JSON.stringify(rewrites)).not.toContain('/spaces/:path*')
})
