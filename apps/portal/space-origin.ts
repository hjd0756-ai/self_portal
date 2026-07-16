export const defaultSecondBrainOrigin = 'http://127.0.0.1:3201'

const allowedLoopbackHosts = new Set(['127.0.0.1', 'localhost', '[::1]'])

export function parseSecondBrainOrigin(value: string = defaultSecondBrainOrigin): string {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: valid absolute URL required')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: http or https required')
  }
  if (url.username || url.password) {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: credentials are not allowed')
  }
  if (url.pathname !== '/') {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: path must be /')
  }
  if (url.search) {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: query is not allowed')
  }
  if (url.hash) {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: hash is not allowed')
  }
  if (!allowedLoopbackHosts.has(url.hostname)) {
    throw new Error('Invalid SECOND_BRAIN_ORIGIN: loopback host required')
  }

  return url.origin
}
