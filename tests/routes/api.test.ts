import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import type { Scene } from '@/lib/contracts'
import { handleError } from '@/lib/http'

let directory: string

const customScene: Scene = {
  slug: 'custom', space: 'work', name: '自定义', subtitle: 'CUSTOM',
  description: '自定义场景', icon: 'spark', accent: '#ffffff', sortOrder: 50,
  enabled: true, path: '/scenes/custom', builtIn: false,
}

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'portal-routes-'))
  process.env.PORTAL_DB_PATH = join(directory, 'portal.db')
})

afterAll(async () => {
  const { closePortalForTests } = await import('@/lib/portal')
  closePortalForTests()
  delete process.env.PORTAL_DB_PATH
  rmSync(directory, { recursive: true, force: true })
  expect(existsSync(directory)).toBe(false)
})

async function json(response: Response) {
  return response.json() as Promise<Record<string, unknown>>
}

describe('portal route handlers', () => {
  it('lists the four seeded scenes', async () => {
    const { GET } = await import('@/app/api/scenes/route')
    const response = await GET()
    expect(response.status).toBe(200)
    expect((await json(response)).data).toHaveLength(4)
  })

  it('lists disabled scenes and atomically reorders a complete space with one request', async () => {
    const sceneRoute = await import('@/app/api/scenes/route')
    const itemRoute = await import('@/app/api/scenes/[slug]/route')
    await itemRoute.PUT(new Request('http://localhost/api/scenes/fitness', { method: 'PUT', body: JSON.stringify({ enabled: false }) }), { params: Promise.resolve({ slug: 'fitness' }) })
    const listed = await json(await sceneRoute.GET()) as { data: Scene[] }
    expect(listed.data.find((scene) => scene.slug === 'fitness')?.enabled).toBe(false)
    const life = listed.data.filter((scene) => scene.space === 'life').map((scene) => scene.slug).reverse()
    const response = await sceneRoute.PUT(new Request('http://localhost/api/scenes', { method: 'PUT', body: JSON.stringify({ orderedSlugs: life }) }))
    expect(response.status).toBe(200)
    expect(((await json(response)).data as Scene[]).map((scene) => scene.slug)).toEqual(life)
  })

  it('reports malformed scene fields with 400', async () => {
    const { POST } = await import('@/app/api/scenes/route')
    const response = await POST(new Request('http://localhost/api/scenes', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: ' ' }),
    }))
    expect(response.status).toBe(400)
    expect(await json(response)).toMatchObject({
      error: { code: 'VALIDATION_ERROR', fields: expect.objectContaining({ slug: expect.any(Array), name: expect.any(Array) }) },
    })
  })

  it('maps malformed JSON to a stable validation error without parser details', async () => {
    const { POST } = await import('@/app/api/scenes/route')
    const response = await POST(new Request('http://localhost/api/scenes', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"name":',
    }))
    expect(response.status).toBe(400)
    expect(await json(response)).toEqual({
      error: { code: 'VALIDATION_ERROR', message: '请求正文必须是有效的 JSON' },
    })
  })

  it('maps duplicate slugs to 409', async () => {
    const { POST } = await import('@/app/api/scenes/route')
    const request = () => new Request('http://localhost/api/scenes', { method: 'POST', body: JSON.stringify(customScene) })
    expect((await POST(request())).status).toBe(200)
    expect((await POST(request())).status).toBe(409)
  })

  it('maps a missing scene to 404', async () => {
    const { GET } = await import('@/app/api/scenes/[slug]/route')
    const response = await GET(new Request('http://localhost/api/scenes/missing'), { params: Promise.resolve({ slug: 'missing' }) })
    expect(response.status).toBe(404)
  })

  it('maps deletion of a built-in scene to 409', async () => {
    const { DELETE } = await import('@/app/api/scenes/[slug]/route')
    const response = await DELETE(new Request('http://localhost/api/scenes/reading'), { params: Promise.resolve({ slug: 'reading' }) })
    expect(response.status).toBe(409)
  })

  it('puts and deletes focus and returns the resulting state', async () => {
    const { PUT, DELETE } = await import('@/app/api/focus/route')
    const put = await PUT(new Request('http://localhost/api/focus', {
      method: 'PUT', body: JSON.stringify({ sceneSlug: 'reading', nextStep: ' 继续阅读 ' }),
    }))
    expect(await json(put)).toEqual({ data: { sceneSlug: 'reading', nextStep: '继续阅读' } })
    const cleared = await DELETE()
    expect(await json(cleared)).toEqual({ data: null })
  })

  it('rejects a recent visit to an unknown scene', async () => {
    const { POST } = await import('@/app/api/recent/route')
    const response = await POST(new Request('http://localhost/api/recent', {
      method: 'POST', body: JSON.stringify({ sceneSlug: 'unknown' }),
    }))
    expect(response.status).toBe(404)
  })

  it('searches only the matching reading scene', async () => {
    const { GET } = await import('@/app/api/search/route')
    const response = await GET(new Request('http://localhost/api/search?q=读书'))
    expect((await json(response)).data).toMatchObject([{ slug: 'reading' }])
  })

  it('does not expose details from unknown errors', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = handleError(new Error('C:\\private\\person.json: secret'))
    expect(response.status).toBe(500)
    expect(await json(response)).toEqual({ error: { code: 'INTERNAL_ERROR', message: '门户暂时无法完成此操作' } })
    expect(consoleError).toHaveBeenCalledOnce()
    consoleError.mockRestore()
  })
})
