import { afterEach, describe, expect, it, vi } from 'vitest'

import { parseSecondBrainOrigin } from '../../space-origin'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('Second Brain origin parser', () => {
  it.each([
    ['http://127.0.0.1:3201', 'http://127.0.0.1:3201'],
    ['https://localhost:443/', 'https://localhost'],
    ['http://[::1]:3201/', 'http://[::1]:3201'],
  ])('normalizes allowed loopback origin %s', (input, expected) => {
    expect(parseSecondBrainOrigin(input)).toBe(expected)
  })

  it.each([
    ['ftp://127.0.0.1:3201', 'http or https'],
    ['http://user:secret@127.0.0.1:3201', 'credentials'],
    ['http://127.0.0.1:3201/path', 'path'],
    ['http://127.0.0.1:3201?mode=dev', 'query'],
    ['http://127.0.0.1:3201#status', 'hash'],
    ['http://192.168.1.10:3201', 'loopback'],
    ['not a URL', 'valid absolute URL'],
  ])('rejects %s with a clear %s error', (input, reason) => {
    expect(() => parseSecondBrainOrigin(input)).toThrow(`Invalid SECOND_BRAIN_ORIGIN: ${reason}`)
  })

  it('is shared by Next config and the runtime registry', async () => {
    vi.stubEnv('SECOND_BRAIN_ORIGIN', 'HTTP://LOCALHOST:3201/')
    const [{ default: nextConfig }, { getSpaceRegistration }] = await Promise.all([
      import('../../next.config'),
      import('@/spaces/registry'),
    ])

    expect(getSpaceRegistration('second-brain')?.origin).toBe('http://localhost:3201')
    const rewrites = await nextConfig.rewrites?.()
    expect(rewrites && 'fallback' in rewrites ? rewrites.fallback : []).toEqual([{
      source: '/spaces/second-brain/:path*',
      destination: 'http://localhost:3201/spaces/second-brain/:path*',
    }])
  })
})
