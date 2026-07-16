import { parseSpaceManifest, type SpaceManifest } from '@self-portal/space-contract'

export interface SpaceRegistration {
  manifest: SpaceManifest
  origin: string
}

const secondBrain = Object.freeze<SpaceRegistration>({
  manifest: parseSpaceManifest({
    protocolVersion: 1,
    id: 'second-brain',
    name: '我的第二大脑',
    category: 'life',
    basePath: '/spaces/second-brain',
    healthPath: '/api/health',
  }),
  origin: process.env.SECOND_BRAIN_ORIGIN ?? 'http://127.0.0.1:3201',
})

const registrations = new Map([[secondBrain.manifest.id, secondBrain]])

export const getSpaceRegistration = (id: string): SpaceRegistration | null => registrations.get(id) ?? null
export const listSpaceRegistrations = (): SpaceRegistration[] => [...registrations.values()]
