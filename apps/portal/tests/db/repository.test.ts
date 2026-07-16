import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { createPortalRepository } from '@/db/repository'
import type { Scene } from '@/lib/contracts'

const temporaryDirectories: string[] = []
const repositories: ReturnType<typeof createPortalRepository>[] = []

function createRepository() {
  const directory = mkdtempSync(join(tmpdir(), 'portal-repository-'))
  temporaryDirectories.push(directory)
  const repository = createPortalRepository(join(directory, 'portal.db'))
  repositories.push(repository)
  return repository
}

afterEach(() => {
  for (const repository of repositories.splice(0)) repository.close()
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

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
    expect(repository.getScene('second-brain')?.path).toBe('/spaces/second-brain')
    expect(repository.listScenes().map((scene) => scene.description)).toEqual([
      '进入招聘筛选工作台。门户首版仅提供入口，具体流程将在后续空间中建设。',
      '沉淀想法、知识与项目资料，建立连接，并在需要时快速找到答案。',
      '管理想读、在读与读完的书，让摘录、感想和知识真正留下来。',
      '安排训练计划，记录动作、重量与身体状态，看见长期积累的变化。',
    ])
  })

  it('preserves persisted scenes and user edits across repository restarts', () => {
    const directory = mkdtempSync(join(tmpdir(), 'portal-repository-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'portal.db')
    const first = createPortalRepository(databasePath)
    repositories.push(first)
    first.migrate()
    first.seedBuiltIns()
    first.updateScene('reading', { name: '我的阅读' })
    first.insertScene(scene())

    const restarted = createPortalRepository(databasePath)
    repositories.push(restarted)
    restarted.migrate()
    restarted.seedBuiltIns()

    expect(restarted.getScene('reading')?.name).toBe('我的阅读')
    expect(restarted.getScene('custom')).toEqual(scene())
  })

  it('migrates the built-in Second Brain path without changing user-editable text', () => {
    const repository = createRepository()
    repository.migrate()
    repository.seedBuiltIns()
    repository.updateScene('second-brain', {
      name: '我的知识花园',
      subtitle: 'MY GARDEN',
      description: '这些文字属于我，不应被迁移覆盖。',
      path: '/scenes/second-brain',
    })

    repository.migrate()
    repository.migrate()

    expect(repository.getScene('second-brain')).toMatchObject({
      name: '我的知识花园',
      subtitle: 'MY GARDEN',
      description: '这些文字属于我，不应被迁移覆盖。',
      path: '/spaces/second-brain',
    })
  })

  it('closes its SQLite connection so the temporary database can be deleted', () => {
    const directory = mkdtempSync(join(tmpdir(), 'portal-repository-close-'))
    const repository = createPortalRepository(join(directory, 'portal.db'))
    repository.migrate()

    repository.close()
    rmSync(directory, { recursive: true })

    expect(existsSync(directory)).toBe(false)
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

  it('reorders scenes atomically and rolls back every sort order when one slug is missing', () => {
    const repository = createRepository()
    repository.migrate()
    repository.insertScene(scene({ slug: 'one', sortOrder: 10, path: '/one' }))
    repository.insertScene(scene({ slug: 'two', sortOrder: 20, path: '/two' }))

    expect(() => repository.reorderScenes(['two', 'missing', 'one'])).toThrow('Scene not found: missing')
    expect(repository.listScenes().map(({ slug, sortOrder }) => [slug, sortOrder])).toEqual([['one', 10], ['two', 20]])

    expect(repository.reorderScenes(['two', 'one']).map((item) => item.slug)).toEqual(['two', 'one'])
    expect(repository.listScenes().map(({ slug, sortOrder }) => [slug, sortOrder])).toEqual([['two', 0], ['one', 1]])
  })
})
