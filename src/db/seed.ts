import type { Scene } from '@/lib/contracts'
import type { PortalDatabase } from './connection'

export const builtInScenes: Scene[] = [
  { slug: 'resume-screening', space: 'work', name: '简历筛选', subtitle: 'RESUME SCREENING', description: '', icon: 'briefcase', accent: '#819fff', sortOrder: 10, enabled: true, path: '/scenes/resume-screening', builtIn: true },
  { slug: 'second-brain', space: 'life', name: '我的第二大脑', subtitle: 'SECOND BRAIN', description: '', icon: 'spark', accent: '#819fff', sortOrder: 10, enabled: true, path: '/scenes/second-brain', builtIn: true },
  { slug: 'reading', space: 'life', name: '读书', subtitle: 'READING', description: '', icon: 'book', accent: '#c29fff', sortOrder: 20, enabled: true, path: '/scenes/reading', builtIn: true },
  { slug: 'fitness', space: 'life', name: '健身', subtitle: 'FITNESS', description: '', icon: 'arrow-up-right', accent: '#62d3b1', sortOrder: 30, enabled: true, path: '/scenes/fitness', builtIn: true },
]

export function seedBuiltInScenes(database: PortalDatabase): void {
  const insert = database.prepare(`INSERT INTO scenes
    (slug, space, name, subtitle, description, icon, accent, sort_order, enabled, path, built_in, created_at, updated_at)
    VALUES (@slug, @space, @name, @subtitle, @description, @icon, @accent, @sortOrder, @enabled, @path, @builtIn, @now, @now)
    ON CONFLICT(slug) DO NOTHING`)
  const seed = database.transaction(() => {
    for (const scene of builtInScenes) insert.run({ ...scene, enabled: Number(scene.enabled), builtIn: Number(scene.builtIn), now: new Date().toISOString() })
  })
  seed()
}
