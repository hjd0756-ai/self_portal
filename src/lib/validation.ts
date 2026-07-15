import { z } from 'zod'

const trimmedText = (field: string, maximum: number) => z.string().trim().min(1, `${field}不能为空`).max(maximum, `${field}不能超过${maximum}个字符`)

export const sceneSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '场景标识符格式无效'),
  space: z.enum(['work', 'life'], { error: '场景空间必须是 work 或 life' }),
  name: trimmedText('场景名称', 40),
  subtitle: z.string().trim(),
  description: trimmedText('场景说明', 240),
  icon: z.string().trim().min(1, '场景图标不能为空'),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, '场景强调色必须是六位十六进制颜色'),
  sortOrder: z.number().int('场景排序必须是整数'),
  enabled: z.boolean(),
  path: z.string().regex(/^\/(?!\/)/, '场景路径必须是站内路径'),
  builtIn: z.boolean(),
})

export const focusSchema = z.object({
  sceneSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '场景标识符格式无效'),
  nextStep: trimmedText('焦点下一步', 120),
})
