import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import Database from 'better-sqlite3'

export function openDatabase(dbPath = join(process.cwd(), 'data', 'portal.db')) {
  mkdirSync(dirname(dbPath), { recursive: true })
  const database = new Database(dbPath, { timeout: 5_000 })
  database.pragma('foreign_keys = ON')
  return database
}

export type PortalDatabase = ReturnType<typeof openDatabase>
