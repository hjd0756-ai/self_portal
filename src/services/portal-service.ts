import type { FocusState, PortalRepository, RecentVisit, Scene, SceneCreate, SceneUpdate } from '@/lib/contracts'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors'
import { builtInSceneUpdateSchema, focusSchema, sceneCreateSchema, sceneOrderSchema, sceneSchema, sceneUpdateSchema, searchQuerySchema, slugSchema, visitedAtSchema } from '@/lib/validation'
import type { ZodType } from 'zod'

export interface HomeData {
  work: Scene[]
  life: Scene[]
  focus: (FocusState & { scene: Scene }) | null
  recent: RecentVisit[]
}

export interface PortalService {
  getHomeData(): HomeData
  listScenesForManagement(): Scene[]
  getScene(slug: string): Scene
  createScene(scene: SceneCreate): Scene
  updateScene(slug: string, patch: SceneUpdate): Scene
  reorderScenes(orderedSlugs: string[]): Scene[]
  deleteScene(slug: string): void
  searchScenes(query: string): Scene[]
  setFocus(focus: FocusState): FocusState
  clearFocus(): void
  recordVisit(slug: string, visitedAt?: string): void
}

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? '输入无效', { cause: result.error })
  }
  return result.data
}

export function createPortalService(repository: PortalRepository): PortalService {
  const requireScene = (slug: string): Scene => {
    const validatedSlug = parse(slugSchema, slug)
    const scene = repository.getScene(validatedSlug)
    if (!scene) throw new NotFoundError(`场景不存在：${validatedSlug}`)
    return scene
  }

  return {
    getHomeData() {
      const scenes = repository.listScenes()
      const focusState = repository.getFocus()
      const focusedScene = focusState ? scenes.find((scene) => scene.slug === focusState.sceneSlug) : undefined
      const recent = repository.listRecent(repository.listScenes({ includeDisabled: true }).length)
        .filter((visit) => visit.scene.enabled)
        .slice(0, 3)
      return {
        work: scenes.filter((scene) => scene.space === 'work'),
        life: scenes.filter((scene) => scene.space === 'life'),
        focus: focusState && focusedScene ? { ...focusState, scene: focusedScene } : null,
        recent,
      }
    },

    listScenesForManagement: () => repository.listScenes({ includeDisabled: true }),

    getScene: requireScene,

    createScene(candidate) {
      const scene = parse(sceneCreateSchema, candidate)
      if (repository.getScene(scene.slug)) throw new ConflictError(`场景标识符已存在：${scene.slug}`)
      return repository.insertScene(scene)
    },

    updateScene(slug, patch) {
      const validatedSlug = parse(slugSchema, slug)
      const current = requireScene(validatedSlug)
      const allowedPatch = parse(current.builtIn ? builtInSceneUpdateSchema : sceneUpdateSchema, patch) as SceneUpdate & { slug?: unknown; builtIn?: unknown }
      delete allowedPatch.slug
      delete allowedPatch.builtIn
      const merged = parse(sceneSchema, { ...current, ...allowedPatch, slug: current.slug })
      const saved = repository.updateScene(validatedSlug, merged)
      if (!saved.enabled && repository.getFocus()?.sceneSlug === validatedSlug) repository.clearFocus()
      return saved
    },

    reorderScenes(candidate) {
      const orderedSlugs = parse(sceneOrderSchema, candidate)
      const scenes = orderedSlugs.map(requireScene)
      const space = scenes[0]!.space
      if (scenes.some((scene) => scene.space !== space)) throw new ValidationError('只能在同一空间内排序')
      const expected = repository.listScenes({ includeDisabled: true }).filter((scene) => scene.space === space).map((scene) => scene.slug)
      if (expected.length !== orderedSlugs.length || expected.some((slug) => !orderedSlugs.includes(slug))) throw new ValidationError('场景顺序必须包含该空间的全部场景')
      return repository.reorderScenes(orderedSlugs)
    },

    deleteScene(slug) {
      const validatedSlug = parse(slugSchema, slug)
      const scene = requireScene(validatedSlug)
      if (scene.builtIn) throw new ConflictError('内置场景不能删除')
      if (repository.getFocus()?.sceneSlug === validatedSlug) repository.clearFocus()
      repository.deleteScene(validatedSlug)
    },

    searchScenes(query) {
      const needle = parse(searchQuerySchema, query).toLocaleLowerCase()
      if (!needle) return []
      return repository.listScenes().filter((scene) =>
        [scene.name, scene.subtitle, scene.description].some((value) => value.toLocaleLowerCase().includes(needle)),
      )
    },

    setFocus(candidate) {
      const focus = parse(focusSchema, candidate)
      const scene = requireScene(focus.sceneSlug)
      if (!scene.enabled) throw new ConflictError('不能将已停用场景设为焦点')
      return repository.setFocus(focus)
    },

    clearFocus() {
      repository.clearFocus()
    },

    recordVisit(slug, visitedAt = new Date().toISOString()) {
      const validatedSlug = parse(slugSchema, slug)
      requireScene(validatedSlug)
      repository.recordVisit(validatedSlug, parse(visitedAtSchema, visitedAt))
    },
  }
}
