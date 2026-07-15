import type { FocusState, PortalRepository, RecentVisit, Scene, SceneUpdate } from '@/lib/contracts'
import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors'
import { focusSchema, sceneSchema } from '@/lib/validation'
import type { ZodType } from 'zod'

export interface HomeData {
  work: Scene[]
  life: Scene[]
  focus: (FocusState & { scene: Scene }) | null
  recent: RecentVisit[]
}

export interface PortalService {
  getHomeData(): HomeData
  getScene(slug: string): Scene
  createScene(scene: Scene): Scene
  updateScene(slug: string, patch: SceneUpdate): Scene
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
    const scene = repository.getScene(slug)
    if (!scene) throw new NotFoundError(`场景不存在：${slug}`)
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

    getScene: requireScene,

    createScene(candidate) {
      const scene = parse(sceneSchema, candidate)
      if (repository.getScene(scene.slug)) throw new ConflictError(`场景标识符已存在：${scene.slug}`)
      return repository.insertScene(scene)
    },

    updateScene(slug, patch) {
      const current = requireScene(slug)
      const allowedPatch = { ...patch } as SceneUpdate & { slug?: string }
      delete allowedPatch.slug
      const merged = parse(sceneSchema, { ...current, ...allowedPatch, slug: current.slug })
      const saved = repository.updateScene(slug, merged)
      if (!saved.enabled && repository.getFocus()?.sceneSlug === slug) repository.clearFocus()
      return saved
    },

    deleteScene(slug) {
      const scene = requireScene(slug)
      if (scene.builtIn) throw new ConflictError('内置场景不能删除')
      if (repository.getFocus()?.sceneSlug === slug) repository.clearFocus()
      repository.deleteScene(slug)
    },

    searchScenes(query) {
      const needle = query.trim().toLocaleLowerCase()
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
      requireScene(slug)
      repository.recordVisit(slug, visitedAt)
    },
  }
}
