import { resolve } from 'node:path'
import nextConfig from '../../next.config'

it('pins Turbopack to the current monorepo root', () => {
  expect(nextConfig.turbopack?.root).toBe(resolve(process.cwd(), '../..'))
})
