import { z } from 'zod'
import { isSafeInternalPath } from '@/lib/safe-internal-path'

const trimmedText = (field: string, maximum: number) => z.string().trim().min(1, `${field}不能为空`).max(maximum, `${field}不能超过${maximum}个字符`)

export const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '场景标识符格式无效')

export const sceneSchema = z.object({
  slug: slugSchema,
  space: z.enum(['work', 'life'], { error: '场景空间必须是 work 或 life' }),
  name: trimmedText('场景名称', 40),
  subtitle: z.string().trim(),
  description: trimmedText('场景说明', 240),
  icon: z.string().trim().min(1, '场景图标不能为空'),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, '场景强调色必须是六位十六进制颜色'),
  sortOrder: z.number().int('场景排序必须是整数'),
  enabled: z.boolean(),
  path: z.string().refine(isSafeInternalPath, '场景路径必须是站内路径'),
  builtIn: z.boolean(),
})

export const sceneCreateSchema = sceneSchema.omit({ builtIn: true }).extend({
  builtIn: z.unknown().optional(),
}).transform((scene) => ({ ...scene, builtIn: false as const }))

export const focusSchema = z.object({
  sceneSlug: slugSchema,
  nextStep: trimmedText('焦点下一步', 120),
})

export const sceneUpdateSchema = sceneSchema.omit({ slug: true, builtIn: true }).partial().extend({
  slug: z.unknown().optional(),
  builtIn: z.unknown().optional(),
}).superRefine((value, context) => {
  if (value.builtIn !== undefined) {
    context.addIssue({ code: 'custom', path: ['builtIn'], message: '内置场景标志不可修改' })
  }
})

export const builtInSceneUpdateSchema = sceneSchema.pick({
  description: true, sortOrder: true, enabled: true,
}).partial().strict()

export const searchQuerySchema = z.string().trim().max(200, '搜索内容不能超过200个字符')
export const sceneOrderSchema = z.array(slugSchema).min(1, '场景顺序不能为空').refine((slugs) => new Set(slugs).size === slugs.length, '场景顺序不能包含重复项')
export const visitedAtSchema = z.string().datetime({ offset: true, message: '访问时间必须是 ISO 日期时间' })
