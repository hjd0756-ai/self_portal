import { createPortalRepository, initializeDatabase } from '@/db/repository'
import { createPortalService } from '@/services/portal-service'

const repository = createPortalRepository(process.env.PORTAL_DB_PATH)
initializeDatabase(repository)
let closedForTests = false

export const portalService = createPortalService(repository)

export function closePortalForTests(): void {
  if (process.env.NODE_ENV !== 'test') throw new Error('Portal teardown is only available in tests')
  if (closedForTests) return
  repository.close()
  closedForTests = true
}
