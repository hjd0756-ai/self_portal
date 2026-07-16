const validationOrigin = 'https://portal.local'

export function isSafeInternalPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(path)) return false
  try {
    return new URL(path, validationOrigin).origin === validationOrigin
  } catch {
    return false
  }
}
