type DashboardFetch = (path: string, init: RequestInit) => Promise<Response>
type CreateOptions = { cloneFrom?: string; model?: string; provider?: string }
type ProfileResult = { name: string; path: string }

export function createProfileFetcher(
  base: string,
  token: string,
  doFetch: (url: string, init: RequestInit) => Promise<Response> = (url, init) => fetch(url, init),
): DashboardFetch {
  let parsed: URL
  try {
    parsed = new URL(base)
  } catch {
    throw new Error('A remote profile HTTPS URL is required')
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Remote profiles require an HTTPS URL without credentials')
  }
  if (!token.trim()) throw new Error('Remote profile token is required')
  const root = parsed.toString().replace(/\/+$/, '')
  return async (path, init) => {
    if (!/^\/api\/profiles(?:\/[a-z0-9_-]+(?:\/(?:soul|description|model))?)?$/.test(path)) {
      throw new Error('Invalid remote profile path')
    }
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${token}`)
    return doFetch(root + path, { ...init, headers, redirect: 'error' })
  }
}

function profileName(name: string): string {
  const result = name.trim()
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(result) || result === 'default') {
    throw new Error('Invalid profile name')
  }
  return result
}

async function requireRemoteSuccess(response: Response, fallback: string): Promise<void> {
  if (response.ok) return
  const data: unknown = await response.json().catch(() => null)
  const result = data && typeof data === 'object' && !Array.isArray(data)
    ? data as Record<string, unknown>
    : {}
  if (result.code === 'HERMES_MINI_OFFLINE') {
    throw new Error('Hermes Mini está desconectado. Inicie iniciar.bat na máquina do agente e aguarde a conexão.')
  }
  if (result.code === 'HERMES_BACKUP_FAILED') {
    throw new Error('O perfil pode ter sido criado localmente, mas o backup no GitHub falhou. Confira antes de repetir.')
  }
  throw new Error(typeof result.error === 'string' ? result.error : `${fallback} (${response.status})`)
}

async function send(fetcher: DashboardFetch, path: string, method: string, body: object): Promise<Record<string, unknown>> {
  const response = await fetcher(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  await requireRemoteSuccess(response, 'Remote profile request failed')
  const data: unknown = await response.json()
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid dashboard response')
  const result = data as Record<string, unknown>
  if (result.ok === false) throw new Error('Dashboard could not complete profile operation')
  return result
}

export async function createRemoteProfile(fetcher: DashboardFetch, name: string, options: CreateOptions): Promise<ProfileResult> {
  const normalized = profileName(name)
  const body: Record<string, string | boolean> = { name: normalized }
  if (options.cloneFrom) body.clone_from = options.cloneFrom
  else body.clone_from_default = true
  let explicitModel = options.model
  if (explicitModel && !options.provider) {
    const response = await fetcher('/api/profiles', {
      method: 'GET', signal: AbortSignal.timeout(30_000),
    })
    await requireRemoteSuccess(response, 'Could not read the default profile model')
    const result = await response.json() as {
      profiles?: Array<{ is_default?: boolean; model?: string }>
    }
    const defaultModel = result.profiles?.find(profile => profile.is_default)?.model
    if (explicitModel !== defaultModel) {
      throw new Error('A provider is required for a non-default model')
    }
    explicitModel = undefined
  }
  if (explicitModel) body.model = explicitModel
  if (options.provider && explicitModel) body.provider = options.provider
  const result = await send(fetcher, '/api/profiles', 'POST', body)
  if (explicitModel && result.model_set === false) {
    throw new Error('Profile was created, but its model could not be assigned; check the profile before retrying')
  }
  if (result.name !== normalized || typeof result.path !== 'string') throw new Error('Invalid dashboard profile response')
  return { name: normalized, path: result.path }
}

export async function updateRemoteProfile(fetcher: DashboardFetch, name: string, patch: Record<string, unknown>): Promise<void> {
  const normalized = profileName(name)
  const allowed = new Set(['system_prompt', 'description', 'model', 'provider'])
  if (Object.keys(patch).some(key => !allowed.has(key))) throw new Error('Unsupported profile update')
  for (const value of Object.values(patch)) {
    if (value !== undefined && typeof value !== 'string') throw new Error('Invalid profile update')
  }
  let model = patch.model as string | undefined
  let provider = patch.provider as string | undefined
  if ((model !== undefined || provider !== undefined) && (!model || !provider)) {
    const response = await fetcher('/api/profiles', {
      method: 'GET', signal: AbortSignal.timeout(30_000),
    })
    await requireRemoteSuccess(response, 'Could not read the current profile model')
    const result = await response.json() as {
      profiles?: Array<{ name?: string; model?: unknown; provider?: unknown }>
    }
    const current = result.profiles?.find(profile => profile.name === normalized)
    if (!model && typeof current?.model === 'string') model = current.model
    if (!provider && typeof current?.provider === 'string') provider = current.provider
    if (!model || !provider) throw new Error('Both provider and model are required')
  }
  const prefix = `/api/profiles/${encodeURIComponent(normalized)}`
  if (typeof patch.system_prompt === 'string') await send(fetcher, `${prefix}/soul`, 'PUT', { content: patch.system_prompt })
  if (typeof patch.description === 'string') await send(fetcher, `${prefix}/description`, 'PUT', { description: patch.description })
  if (patch.model !== undefined || patch.provider !== undefined) {
    await send(fetcher, `${prefix}/model`, 'PUT', { model, provider })
  }
}

