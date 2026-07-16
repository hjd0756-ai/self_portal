import type { PortalDatabase } from './connection'
import { schema } from './schema'

export function migrateDatabase(database: PortalDatabase): void {
  database.exec(schema)
}
