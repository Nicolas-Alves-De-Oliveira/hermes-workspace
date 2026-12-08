type DashboardFetch = (path: string, init: RequestInit) => Promise<Response>
type CreateOptions = { cloneFrom?: string; model?: string; provider?: string }
type ProfileResult = { name: string; path: string }

function profileName(name: string): string {
  const result = name.trim()
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(result) || result === 'default') {
    throw new Error('Invalid profile name')
  }
  return result
}

async function send(fetcher: DashboardFetch, path: string, method: string, body: object): Promise<Record<string, unknown>> {
  const response = await fetcher(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`Remote profile request failed (${response.status})`)
  const data: unknown = await response.json()
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid dashboard response')
  const result = data as Record<string, unknown>
  if (result.ok === false || result.model_set === false) throw new Error('Dashboard could not complete profile operation')
  return result
}

export async function createRemoteProfile(fetcher: DashboardFetch, name: string, options: CreateOptions): Promise<ProfileResult> {
  const normalized = profileName(name)
  const body: Record<string, string> = { name: normalized }
  if (options.cloneFrom) body.clone_from = options.cloneFrom
  if (options.model) body.model = options.model
  if (options.provider) body.provider = options.provider
  const result = await send(fetcher, '/api/profiles', 'POST', body)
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
  if ((patch.model !== undefined || patch.provider !== undefined) && (!patch.model || !patch.provider)) {
    throw new Error('Both provider and model are required')
  }
  const prefix = `/api/profiles/${encodeURIComponent(normalized)}`
  if (typeof patch.system_prompt === 'string') await send(fetcher, `${prefix}/soul`, 'PUT', { content: patch.system_prompt })
  if (typeof patch.description === 'string') await send(fetcher, `${prefix}/description`, 'PUT', { description: patch.description })
  if (patch.model !== undefined || patch.provider !== undefined) {
    await send(fetcher, `${prefix}/model`, 'PUT', { model: patch.model, provider: patch.provider })
  }
}

