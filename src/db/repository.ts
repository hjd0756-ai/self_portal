import type { PortalRepository, RecentVisit, Scene } from '@/lib/contracts'
import { openDatabase } from './connection'
import { migrateDatabase } from './migrate'
import { seedBuiltInScenes } from './seed'

type SceneRow = Omit<Scene, 'sortOrder' | 'enabled' | 'builtIn'> & { sort_order: number; enabled: number; built_in: number }

function mapScene(row: SceneRow): Scene {
  return { slug: row.slug, space: row.space, name: row.name, subtitle: row.subtitle, description: row.description, icon: row.icon, accent: row.accent, sortOrder: row.sort_order, enabled: Boolean(row.enabled), path: row.path, builtIn: Boolean(row.built_in) }
}

const sceneColumns = 'slug, space, name, subtitle, description, icon, accent, sort_order, enabled, path, built_in'

export function createPortalRepository(dbPath?: string): PortalRepository {
  const database = openDatabase(dbPath)
  const getScene = (slug: string): Scene | null => {
    const row = database.prepare(`SELECT ${sceneColumns} FROM scenes WHERE slug = ?`).get(slug) as SceneRow | undefined
    return row ? mapScene(row) : null
  }
  const reorder = database.transaction((orderedSlugs: string[]): Scene[] => {
    const statement = database.prepare('UPDATE scenes SET sort_order = ?, updated_at = ? WHERE slug = ?')
    const now = new Date().toISOString()
    orderedSlugs.forEach((slug, index) => {
      if (statement.run(index, now, slug).changes !== 1) throw new Error(`Scene not found: ${slug}`)
    })
    return orderedSlugs.map((slug) => getScene(slug)!)
  })
  return {
    close: () => database.close(),
    migrate: () => migrateDatabase(database),
    seedBuiltIns: () => seedBuiltInScenes(database),
    listScenes: (options) => (database.prepare(`SELECT ${sceneColumns} FROM scenes ${options?.includeDisabled ? '' : 'WHERE enabled = 1'} ORDER BY CASE space WHEN 'work' THEN 0 ELSE 1 END, sort_order, slug`).all() as SceneRow[]).map(mapScene),
    getScene,
    insertScene(scene) {
      const now = new Date().toISOString()
      database.prepare(`INSERT INTO scenes (slug, space, name, subtitle, description, icon, accent, sort_order, enabled, path, built_in, created_at, updated_at) VALUES (@slug, @space, @name, @subtitle, @description, @icon, @accent, @sortOrder, @enabled, @path, @builtIn, @now, @now)`).run({ ...scene, enabled: Number(scene.enabled), builtIn: Number(scene.builtIn), now })
      return getScene(scene.slug)!
    },
    updateScene(slug, patch) {
      const current = getScene(slug)
      if (!current) throw new Error(`Scene not found: ${slug}`)
      const updated = { ...current, ...patch }
      database.prepare(`UPDATE scenes SET space=@space, name=@name, subtitle=@subtitle, description=@description, icon=@icon, accent=@accent, sort_order=@sortOrder, enabled=@enabled, path=@path, built_in=@builtIn, updated_at=@now WHERE slug=@slug`).run({ ...updated, enabled: Number(updated.enabled), builtIn: Number(updated.builtIn), now: new Date().toISOString() })
      return getScene(slug)!
    },
    reorderScenes: (orderedSlugs) => reorder(orderedSlugs),
    deleteScene: (slug) => { database.prepare('DELETE FROM scenes WHERE slug = ?').run(slug) },
    getFocus() {
      const row = database.prepare('SELECT focus_scene_slug, focus_next_step FROM portal_state WHERE id = 1 AND focus_scene_slug IS NOT NULL').get() as { focus_scene_slug: string; focus_next_step: string } | undefined
      return row ? { sceneSlug: row.focus_scene_slug, nextStep: row.focus_next_step } : null
    },
    setFocus(focus) {
      database.prepare('INSERT INTO portal_state (id, focus_scene_slug, focus_next_step) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET focus_scene_slug=excluded.focus_scene_slug, focus_next_step=excluded.focus_next_step').run(focus.sceneSlug, focus.nextStep)
      return focus
    },
    clearFocus: () => { database.prepare('DELETE FROM portal_state WHERE id = 1').run() },
    recordVisit: (slug, visitedAt) => { database.prepare('INSERT INTO recent_visits (scene_slug, visited_at) VALUES (?, ?) ON CONFLICT(scene_slug) DO UPDATE SET visited_at=excluded.visited_at').run(slug, visitedAt) },
    listRecent(limit) {
      const rows = database.prepare(`SELECT ${sceneColumns.split(', ').map((column) => `s.${column}`).join(', ')}, r.visited_at FROM recent_visits r JOIN scenes s ON s.slug = r.scene_slug ORDER BY r.visited_at DESC LIMIT ?`).all(limit) as (SceneRow & { visited_at: string })[]
      return rows.map((row): RecentVisit => ({ scene: mapScene(row), visitedAt: row.visited_at }))
    },
  }
}

export function initializeDatabase(repository: PortalRepository): void {
  repository.migrate()
  repository.seedBuiltIns()
}
