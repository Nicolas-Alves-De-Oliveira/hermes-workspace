/** Resolve only the Operations agent session format to a named gateway. */
export function remoteProfileBaseUrl(
  sessionKey: string,
  enabled: boolean,
  gatewayBase: string,
): string | undefined {
  if (!enabled || !sessionKey.startsWith('agent:main:ops-')) return undefined
  const name = sessionKey.slice('agent:main:ops-'.length)
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(name)) throw new Error('Invalid profile session')
  if (name === 'default') return undefined
  let url: URL
  try {
    url = new URL(gatewayBase)
  } catch {
    throw new Error('Remote profile gateway must use HTTPS')
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Remote profile gateway must use HTTPS without credentials')
  }
  return `${url.toString().replace(/\/+$/, '')}/p/${name}/v1`
}

