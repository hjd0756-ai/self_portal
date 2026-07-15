import { createPortalRepository, initializeDatabase } from '@/db/repository'
import { createPortalService } from '@/services/portal-service'

const repository = createPortalRepository(process.env.PORTAL_DB_PATH)
initializeDatabase(repository)

export const portalService = createPortalService(repository)
