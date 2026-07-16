import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NextConfig } from 'next'

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const secondBrainOrigin = process.env.SECOND_BRAIN_ORIGIN ?? 'http://127.0.0.1:3201'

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
