import { z } from 'zod'

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const spaceManifestSchema = z.object({
  protocolVersion: z.literal(1),
  id: z.string().regex(slug),
  name: z.string().trim().min(1).max(40),
  category: z.enum(['work', 'life']),
  basePath: z.string().regex(/^\/spaces\/[a-z0-9]+(?:-[a-z0-9]+)*$/),
  healthPath: z.literal('/api/health'),
}).strict()

export const spaceHealthSchema = z.object({
  protocolVersion: z.literal(1),
  spaceId: z.string().regex(slug),
  status: z.literal('ready'),
}).strict()

export type SpaceManifest = z.infer<typeof spaceManifestSchema>
export type SpaceHealth = z.infer<typeof spaceHealthSchema>

export function parseSpaceManifest(value: unknown): SpaceManifest {
  const manifest = spaceManifestSchema.parse(value)
  if (manifest.basePath !== `/spaces/${manifest.id}`) {
    throw new Error('Space basePath must match its id')
  }
  return manifest
}

export function parseSpaceHealth(value: unknown, manifest: SpaceManifest): SpaceHealth {
  const health = spaceHealthSchema.parse(value)
  if (health.spaceId !== manifest.id) throw new Error('Health response spaceId mismatch')
  return health
}
