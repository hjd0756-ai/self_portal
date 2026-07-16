import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import nextConfig from '../../next.config'

const portalRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

it('pins Turbopack to the current monorepo root', () => {
  expect(nextConfig.turbopack?.root).toBe(resolve(portalRoot, '../..'))
})
