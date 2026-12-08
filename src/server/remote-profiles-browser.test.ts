import { afterEach, describe, expect, it, vi } from 'vitest'
import { listProfilesWithFallback, readProfileWithFallback } from './profiles-browser'

describe('remote profile listing', () => {
  afterEach(() => {
    delete process.env.HERMES_REMOTE_PROFILES
    delete process.env.HERMES_PROFILES_API_URL
    delete process.env.HERMES_API_TOKEN
    vi.unstubAllGlobals()
  })

  it('lists and reads the remote profile and its instructions', async () => {
    process.env.HERMES_REMOTE_PROFILES = '1'
    process.env.HERMES_PROFILES_API_URL = 'https://example.test/_profiles'
    process.env.HERMES_API_TOKEN = 'test-token'
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      expect(new Headers(init.headers).get('authorization')).toBe('Bearer test-token')
      if (url.endsWith('/api/profiles/lia/soul')) return Response.json({ content: 'Plan carefully' })
      return Response.json({ profiles: [
        { name: 'default', is_default: true },
        { name: 'lia', description: 'Planner', model: 'auto:smart', provider: 'custom' },
      ] })
    }))
    const list = await listProfilesWithFallback()
    expect(list.profiles.map(p => p.name)).toContain('lia')
    const profile = await readProfileWithFallback('lia')
    expect(profile.systemPrompt).toBe('Plan carefully')
    expect(profile.description).toBe('Planner')
  })

  it('fails closed if the remote source is unavailable', async () => {
    process.env.HERMES_REMOTE_PROFILES = '1'
    process.env.HERMES_PROFILES_API_URL = 'https://example.test/_profiles'
    process.env.HERMES_API_TOKEN = 'test-token'
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    await expect(listProfilesWithFallback()).rejects.toThrow(/remote/i)
  })
})

