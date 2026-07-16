export type ClientError = { message?: string; fields?: Record<string, string[]> }

export async function readClientResponse<T>(response: Response): Promise<{ ok: true; data: T } | { ok: false; error: ClientError }> {
  let body: unknown
  try {
    body = await response.json()
  } catch {
    return { ok: false, error: {} }
  }
  if (!body || typeof body !== 'object') return { ok: false, error: {} }
  if (response.ok && 'data' in body) return { ok: true, data: (body as { data: T }).data }
  const error = 'error' in body && body.error && typeof body.error === 'object' ? body.error as ClientError : {}
  return { ok: false, error }
}
