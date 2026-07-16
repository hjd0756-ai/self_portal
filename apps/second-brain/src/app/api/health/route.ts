import { parseSpaceHealth, parseSpaceManifest } from '@self-portal/space-contract'

const manifest = parseSpaceManifest({
  protocolVersion: 1,
  id: 'second-brain',
  name: '我的第二大脑',
  category: 'life',
  basePath: '/spaces/second-brain',
  healthPath: '/api/health',
})

export function GET() {
  return Response.json(
    parseSpaceHealth(
      {
        protocolVersion: 1,
        spaceId: 'second-brain',
        status: 'ready',
      },
      manifest,
    ),
  )
}
