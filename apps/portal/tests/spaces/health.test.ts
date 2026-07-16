import { afterEach, describe, expect, it, vi } from 'vitest'

import { checkSpaceHealth } from '@/spaces/health'
import { getSpaceRegistration } from '@/spaces/registry'

const registration = getSpaceRegistration('second-brain')!

afterEach(() => {
  vi.useRealTimers()
})

describe('space health', () => {
  it('returns ready for a valid strict health response and requests the registered URL', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(JSON.stringify({
      protocolVersion: 1,
      spaceId: 'second-brain',
      status: 'ready',
    }), { status: 200 }))

    await expect(checkSpaceHealth(registration, { fetch })).resolves.toBe('ready')
    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:3201/spaces/second-brain/api/health',
      expect.objectContaining({ cache: 'no-store', signal: expect.any(AbortSignal) }),
    )
  })

  it('returns offline when the connection is rejected', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError('connection refused'))
    await expect(checkSpaceHealth(registration, { fetch })).resolves.toBe('offline')
  })

  it('aborts after the default 700ms timeout and returns offline', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn<typeof globalThis.fetch>((_input, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    }))

    const result = checkSpaceHealth(registration, { fetch })
    await vi.advanceTimersByTimeAsync(699)
    const signal = fetch.mock.calls[0]?.[1]?.signal
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await expect(result).resolves.toBe('offline')
    expect(signal?.aborted).toBe(true)
  })

  it.each([
    { protocolVersion: 2, spaceId: 'second-brain', status: 'ready' },
    { protocolVersion: 1, spaceId: 'another-space', status: 'ready' },
    { protocolVersion: 1, spaceId: 'second-brain', status: 'ready', extra: true },
  ])('returns incompatible for invalid contract payload %#', async (body) => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200 }),
    )
    await expect(checkSpaceHealth(registration, { fetch })).resolves.toBe('incompatible')
  })

  it('returns incompatible for invalid JSON', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response('{', { status: 200 }),
    )
    await expect(checkSpaceHealth(registration, { fetch })).resolves.toBe('incompatible')
  })

  it('clears the timeout after a completed request', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(JSON.stringify({
      protocolVersion: 1,
      spaceId: 'second-brain',
      status: 'ready',
    }), { status: 200 }))

    await expect(checkSpaceHealth(registration, { fetch })).resolves.toBe('ready')
    expect(vi.getTimerCount()).toBe(0)
  })
})
