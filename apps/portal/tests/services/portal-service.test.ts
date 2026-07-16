import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createPortalRepository } from '@/db/repository'
import type { Scene } from '@/lib/contracts'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors'
import { createPortalService } from '@/services/portal-service'

let directory: string
let repository: ReturnType<typeof createPortalRepository>
let service: ReturnType<typeof createPortalService>

function validScene(overrides: Partial<Scene> = {}): Scene {
  return {
    slug: 'custom', space: 'work', name: '自定义', subtitle: 'CUSTOM',
    description: 'A custom scene', icon: 'spark', accent: '#ffffff',
    sortOrder: 50, enabled: true, path: '/scenes/custom', builtIn: false,
    ...overrides,
  }
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'portal-service-'))
  repository = createPortalRepository(join(directory, 'portal.db'))
  repository.migrate()
  repository.seedBuiltIns()
  service = createPortalService(repository)
})

afterEach(() => {
  repository.close()
  rmSync(directory, { recursive: true, force: true })
})

describe('portal service', () => {
  it('rejects external paths', () => {
    expect(() => service.createScene(validScene({ path: 'https://example.com' }))).toThrow('场景路径必须是站内路径')
  })

  it('rejects paths with backslashes or control characters while preserving internal absolute paths', () => {
    expect(() => service.createScene(validScene({ path: '/\\evil.example/path' }))).toThrow('场景路径必须是站内路径')
    expect(() => service.createScene(validScene({ path: '/scenes/reading\nredirect' }))).toThrow('场景路径必须是站内路径')
    expect(service.createScene(validScene({ path: '/scenes/reading' })).path).toBe('/scenes/reading')
  })

  it('reports validation errors with a stable code', () => {
    expect(() => service.createScene(validScene({ name: ' ' }))).toThrow(ValidationError)
    try { service.createScene(validScene({ name: ' ' })) } catch (error) {
      expect(error).toMatchObject({ code: 'VALIDATION_ERROR' })
    }
  })

  it('rejects empty descriptions', () => {
    expect(() => service.createScene(validScene({ description: ' ' }))).toThrow(ValidationError)
  })

  it('creates and retrieves a valid scene', () => {
    expect(service.createScene(validScene())).toEqual(validScene())
    expect(service.getScene('custom')).toEqual(validScene())
  })

  it('always creates custom scenes regardless of a client-supplied built-in flag', () => {
    expect(service.createScene(validScene({ builtIn: true })).builtIn).toBe(false)
  })

  it('rejects duplicate slugs with a conflict error', () => {
    service.createScene(validScene())
    expect(() => service.createScene(validScene())).toThrow(ConflictError)
  })

  it('reports missing scenes with a not found error', () => {
    expect(() => service.getScene('missing')).toThrow(NotFoundError)
    expect(() => service.updateScene('missing', { name: 'Missing' })).toThrow(NotFoundError)
    expect(() => service.deleteScene('missing')).toThrow(NotFoundError)
    expect(() => service.recordVisit('missing')).toThrow(NotFoundError)
  })

  it('does not allow a built-in scene to be deleted', () => {
    expect(() => service.deleteScene('reading')).toThrow('内置场景不能删除')
  })

  it('deletes a custom scene', () => {
    service.createScene(validScene())
    service.deleteScene('custom')
    expect(() => service.getScene('custom')).toThrow(NotFoundError)
  })

  it('validates a merged update and ignores slug changes', () => {
    service.createScene(validScene())
    expect(() => service.updateScene('custom', { accent: 'blue' })).toThrow(ValidationError)
    expect(service.updateScene('custom', { slug: 'changed', name: '更新后' } as never)).toMatchObject({ slug: 'custom', name: '更新后' })
  })

  it('rejects built-in flag changes and keeps built-in scenes protected', () => {
    expect(() => service.updateScene('reading', { builtIn: false })).toThrow(ValidationError)
    expect(() => service.deleteScene('reading')).toThrow('内置场景不能删除')
    expect(service.getScene('reading').builtIn).toBe(true)
  })

  it.each([
    ['name', { name: '新名称' }],
    ['space', { space: 'work' }],
    ['subtitle', { subtitle: 'NEW' }],
    ['icon', { icon: 'spark' }],
    ['accent', { accent: '#ffffff' }],
    ['path', { path: '/scenes/other' }],
  ])('rejects built-in %s updates while allowing server-owned editable fields', (_field, patch) => {
    expect(() => service.updateScene('reading', patch as never)).toThrow(ValidationError)
    expect(service.updateScene('reading', { description: '更新说明', sortOrder: 25, enabled: false })).toMatchObject({
      name: '读书', description: '更新说明', sortOrder: 25, enabled: false,
    })
  })

  it.each([
    ['getScene', () => service.getScene('../reading')],
    ['updateScene', () => service.updateScene('../reading', { name: '阅读' })],
    ['deleteScene', () => service.deleteScene('../reading')],
    ['recordVisit', () => service.recordVisit('../reading')],
  ])('validates slugs passed to %s', (_method, invoke) => {
    expect(invoke).toThrow(ValidationError)
  })

  it('validates update patches before merging them', () => {
    expect(() => service.updateScene('reading', null as never)).toThrow(ValidationError)
  })

  it('validates search query types and length while allowing an empty query', () => {
    expect(() => service.searchScenes(42 as never)).toThrow(ValidationError)
    expect(() => service.searchScenes('x'.repeat(201))).toThrow(ValidationError)
    expect(service.searchScenes('   ')).toEqual([])
  })

  it('rejects invalid visit timestamps', () => {
    expect(() => service.recordVisit('reading', 'yesterday')).toThrow(ValidationError)
  })

  it('clears focus when its scene is disabled', () => {
    service.setFocus({ sceneSlug: 'reading', nextStep: '继续阅读' })
    service.updateScene('reading', { enabled: false })
    expect(service.getHomeData().focus).toBeNull()
  })

  it('searches name subtitle and description case-insensitively', () => {
    expect(service.searchScenes('second brain').map((scene) => scene.slug)).toContain('second-brain')
    expect(service.searchScenes('招聘').map((scene) => scene.slug)).toContain('resume-screening')
    expect(service.searchScenes('fitness').map((scene) => scene.slug)).toContain('fitness')
  })

  it('searches only enabled scenes in portal order', () => {
    service.createScene(validScene({ slug: 'first', sortOrder: 1, name: 'Match', path: '/first' }))
    service.createScene(validScene({ slug: 'hidden', sortOrder: 0, name: 'Match', path: '/hidden', enabled: false }))
    expect(service.searchScenes('match').map((scene) => scene.slug)).toEqual(['first'])
  })

  it('sets, joins, and clears focus only for enabled scenes', () => {
    expect(service.setFocus({ sceneSlug: 'reading', nextStep: ' 继续阅读 ' })).toEqual({ sceneSlug: 'reading', nextStep: '继续阅读' })
    expect(service.getHomeData().focus).toMatchObject({ nextStep: '继续阅读', scene: { slug: 'reading' } })
    service.clearFocus()
    expect(service.getHomeData().focus).toBeNull()
    service.updateScene('reading', { enabled: false })
    expect(() => service.setFocus({ sceneSlug: 'reading', nextStep: '继续' })).toThrow(ConflictError)
  })

  it('groups enabled scenes and returns at most three recent enabled scenes', () => {
    service.recordVisit('second-brain', '2026-07-15T01:00:00.000Z')
    service.recordVisit('reading', '2026-07-15T02:00:00.000Z')
    service.recordVisit('fitness', '2026-07-15T03:00:00.000Z')
    service.recordVisit('resume-screening', '2026-07-15T04:00:00.000Z')
    service.updateScene('fitness', { enabled: false })

    const home = service.getHomeData()
    expect(home.work.map((scene) => scene.slug)).toEqual(['resume-screening'])
    expect(home.life.map((scene) => scene.slug)).toEqual(['second-brain', 'reading'])
    expect(home.recent.map((visit) => visit.scene.slug)).toEqual(['resume-screening', 'reading', 'second-brain'])
  })

  it('lists disabled scenes for management', () => {
    service.updateScene('reading', { enabled: false })
    expect(service.listScenesForManagement().find((scene) => scene.slug === 'reading')).toMatchObject({ enabled: false })
  })

  it('validates a complete same-space order before atomically reordering scenes', () => {
    const life = service.listScenesForManagement().filter((scene) => scene.space === 'life')
    const reversed = life.map((scene) => scene.slug).reverse()
    expect(service.reorderScenes(reversed).map((scene) => scene.slug)).toEqual(reversed)
    expect(() => service.reorderScenes([reversed[0]!, reversed[0]!])).toThrow(ValidationError)
    expect(() => service.reorderScenes(['reading', 'resume-screening'])).toThrow(ValidationError)
    expect(service.listScenesForManagement().filter((scene) => scene.space === 'life').map((scene) => scene.slug)).toEqual(reversed)
  })
})
