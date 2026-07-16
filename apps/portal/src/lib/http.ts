import { ConflictError, NotFoundError, ValidationError } from '@/lib/errors'

type ErrorEnvelope = { error: { code: string; message: string; fields?: Record<string, string[]> } }

function validationFields(error: ValidationError): Record<string, string[]> | undefined {
  const cause = error.cause as { issues?: Array<{ path: PropertyKey[]; message: string }> } | undefined
  if (!cause?.issues?.length) return undefined
  const fields: Record<string, string[]> = {}
  for (const issue of cause.issues) {
    const field = issue.path.join('.') || '_root'
    fields[field] = [...(fields[field] ?? []), issue.message]
  }
  return fields
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch (error) {
    throw new ValidationError('请求正文必须是有效的 JSON', { cause: error })
  }
}

export function data<T>(value: T, init?: ResponseInit): Response {
  return Response.json({ data: value }, init)
}

export function handleError(error: unknown): Response {
  if (error instanceof ValidationError) {
    const fields = validationFields(error)
    const body: ErrorEnvelope = { error: { code: error.code, message: error.message, ...(fields ? { fields } : {}) } }
    return Response.json(body, { status: 400 })
  }
  if (error instanceof NotFoundError) return Response.json({ error: { code: error.code, message: error.message } }, { status: 404 })
  if (error instanceof ConflictError) return Response.json({ error: { code: error.code, message: error.message } }, { status: 409 })
  console.error('Unhandled portal API error', error)
  return Response.json({ error: { code: 'INTERNAL_ERROR', message: '门户暂时无法完成此操作' } }, { status: 500 })
}

export async function route(action: () => unknown | Promise<unknown>): Promise<Response> {
  try {
    return data(await action())
  } catch (error) {
    return handleError(error)
  }
}
