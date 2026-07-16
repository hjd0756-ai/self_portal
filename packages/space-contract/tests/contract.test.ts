import { parseSpaceHealth, parseSpaceManifest } from '../src'

const manifest = {
  protocolVersion: 1,
  id: 'second-brain',
  name: '我的第二大脑',
  category: 'life',
  basePath: '/spaces/second-brain',
  healthPath: '/api/health',
} as const

it('accepts the V1 Second Brain contract', () => {
  expect(parseSpaceManifest(manifest)).toEqual(manifest)
  expect(parseSpaceHealth({ protocolVersion: 1, spaceId: 'second-brain', status: 'ready' }, manifest))
    .toEqual({ protocolVersion: 1, spaceId: 'second-brain', status: 'ready' })
})

it.each([
  { ...manifest, protocolVersion: 2 },
  { ...manifest, basePath: 'http://example.com' },
  { ...manifest, token: 'secret' },
])('rejects an invalid manifest', (candidate) => {
  expect(() => parseSpaceManifest(candidate)).toThrow()
})

it('rejects a health response for another space', () => {
  expect(() => parseSpaceHealth({ protocolVersion: 1, spaceId: 'reading', status: 'ready' }, manifest)).toThrow()
})
