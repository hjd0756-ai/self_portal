export type Space = 'work' | 'life'

export interface Scene {
  slug: string
  space: Space
  name: string
  subtitle: string
  description: string
  icon: string
  accent: string
  sortOrder: number
  enabled: boolean
  path: string
  builtIn: boolean
}

export type SceneUpdate = Partial<Omit<Scene, 'slug'>>
export type SceneCreate = Omit<Scene, 'builtIn'> & { builtIn?: unknown }

export interface FocusState {
  sceneSlug: string
  nextStep: string
}

export interface RecentVisit {
  scene: Scene
  visitedAt: string
}

export interface PortalRepository {
  close(): void
  migrate(): void
  seedBuiltIns(): void
  listScenes(options?: { includeDisabled?: boolean }): Scene[]
  getScene(slug: string): Scene | null
  insertScene(scene: Scene): Scene
  updateScene(slug: string, patch: SceneUpdate): Scene
  reorderScenes(orderedSlugs: string[]): Scene[]
  deleteScene(slug: string): void
  getFocus(): FocusState | null
  setFocus(focus: FocusState): FocusState
  clearFocus(): void
  recordVisit(slug: string, visitedAt: string): void
  listRecent(limit: number): RecentVisit[]
}
