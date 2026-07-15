import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { createPortalRepository } from '@/db/repository'
import type { Scene } from '@/lib/contracts'

function createRepository() {
  const directory = mkdtempSync(join(tmpdir(), 'portal-repository-'))
  return createPortalRepository(join(directory, 'portal.db'))
}

function scene(overrides: Partial<Scene> = {}): Scene {
  return {
    slug: 'custom',
    space: 'work',
    name: '自定义',
    subtitle: 'CUSTOM',
    description: 'A custom scene',
    icon: 'spark',
    accent: '#ffffff',
    sortOrder: 50,
    enabled: true,
    path: '/scenes/custom',
    builtIn: false,
    ...overrides,
  }
}

describe('portal repository', () => {
  it('seeds built-in scenes idempotently in portal order', () => {
    const repository = createRepository()
    repository.migrate()

    repository.seedBuiltIns()
    repository.seedBuiltIns()

    expect(repository.listScenes().map((scene) => scene.slug)).toEqual([
      'resume-screening',
      'second-brain',
      'reading',
      'fitness',
    ])
  })

  it('preserves persisted scenes and user edits across repository restarts', () => {
    const directory = mkdtempSync(join(tmpdir(), 'portal-repository-'))
    const databasePath = join(directory, 'portal.db')
    const first = createPortalRepository(databasePath)
    first.migrate()
    first.seedBuiltIns()
    first.updateScene('reading', { name: '我的阅读' })
    first.insertScene(scene())

    const restarted = createPortalRepository(databasePath)
    restarted.migrate()
    restarted.seedBuiltIns()

    expect(restarted.getScene('reading')?.name).toBe('我的阅读')
    expect(restarted.getScene('custom')).toEqual(scene())
  })

  it('rejects duplicate scene slugs', () => {
    const repository = createRepository()
    repository.migrate()
    repository.insertScene(scene())

    expect(() => repository.insertScene(scene())).toThrow()
  })

  it('rejects scene spaces outside work and life', () => {
    const repository = createRepository()
    repository.migrate()

    expect(() =>
      repository.insertScene(scene({ space: 'other' as Scene['space'] })),
    ).toThrow()
  })

  it('upserts recent visits without duplicates', () => {
    const repository = createRepository()
    repository.migrate()
    repository.insertScene(scene())

    repository.recordVisit('custom', '2026-07-15T01:00:00.000Z')
    repository.recordVisit('custom', '2026-07-15T02:00:00.000Z')

    expect(repository.listRecent(10)).toEqual([
      { scene: scene(), visitedAt: '2026-07-15T02:00:00.000Z' },
    ])
  })

  it('lists the three most recent visits in descending order', () => {
    const repository = createRepository()
    repository.migrate()
    for (const [slug, visitedAt] of [
      ['one', '2026-07-15T01:00:00.000Z'],
      ['two', '2026-07-15T02:00:00.000Z'],
      ['three', '2026-07-15T03:00:00.000Z'],
      ['four', '2026-07-15T04:00:00.000Z'],
    ] as const) {
      repository.insertScene(scene({ slug, name: slug, path: `/scenes/${slug}` }))
      repository.recordVisit(slug, visitedAt)
    }

    expect(repository.listRecent(3).map((visit) => visit.scene.slug)).toEqual([
      'four',
      'three',
      'two',
    ])
  })

  it('stores, retrieves, and clears focus state', () => {
    const repository = createRepository()
    repository.migrate()
    repository.insertScene(scene())

    expect(repository.getFocus()).toBeNull()
    expect(repository.setFocus({ sceneSlug: 'custom', nextStep: '继续实现' })).toEqual({
      sceneSlug: 'custom',
      nextStep: '继续实现',
    })
    expect(repository.getFocus()).toEqual({ sceneSlug: 'custom', nextStep: '继续实现' })
    repository.clearFocus()
    expect(repository.getFocus()).toBeNull()
  })

  it('updates and deletes scenes while mapping SQLite flags to booleans', () => {
    const repository = createRepository()
    repository.migrate()
    repository.insertScene(scene())

    expect(repository.updateScene('custom', { enabled: false }).enabled).toBe(false)
    expect(repository.listScenes()).toEqual([])
    expect(repository.listScenes({ includeDisabled: true })[0]?.enabled).toBe(false)
    repository.deleteScene('custom')
    expect(repository.getScene('custom')).toBeNull()
  })
})
