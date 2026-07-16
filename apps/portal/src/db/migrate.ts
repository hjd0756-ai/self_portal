import type { PortalDatabase } from './connection'
import { schema } from './schema'

export function migrateDatabase(database: PortalDatabase): void {
  database.exec(schema)
  database.prepare(`UPDATE scenes
    SET path = '/spaces/second-brain', updated_at = ?
    WHERE slug = 'second-brain'
      AND built_in = 1
      AND path = '/scenes/second-brain'`).run(new Date().toISOString())
}
