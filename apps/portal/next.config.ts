import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NextConfig } from 'next'
import { parseSecondBrainOrigin } from './space-origin'

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const secondBrainOrigin = parseSecondBrainOrigin(process.env.SECOND_BRAIN_ORIGIN)

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  transpilePackages: ['@self-portal/space-contract'],
  turbopack: {
    root: workspaceRoot,
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [{
        source: '/spaces/second-brain/:path*',
        destination: `${secondBrainOrigin}/spaces/second-brain/:path*`,
      }],
    }
  },
}

export default nextConfig
