import test from 'node:test'
import assert from 'node:assert/strict'
import { createProfileFetcher, createRemoteProfile, updateRemoteProfile } from './remote-profiles.ts'

test('creates a profile on the agent dashboard', async () => {
  let call
  const fetcher = async (path, options) => {
    call = { path, options }
    return Response.json({ ok: true, name: 'lia', path: '/opt/data/profiles/lia' })
  }
  const result = await createRemoteProfile(fetcher, 'lia', { cloneFrom: 'default' })
  assert.equal(call.path, '/api/profiles')
  assert.equal(call.options.method, 'POST')
  assert.deepEqual(JSON.parse(call.options.body), { name: 'lia', clone_from: 'default' })
  assert.equal(result.name, 'lia')
})

test('accepts default-model creation when dashboard reports no explicit model assignment', async () => {
  const fetcher = async () => Response.json({
    ok: true, name: 'lia', path: '/opt/data/profiles/lia', model_set: false,
  })
  const result = await createRemoteProfile(fetcher, 'lia', {})
  assert.equal(result.name, 'lia')
})

test('writes instructions and description to the remote profile', async () => {
  const calls = []
  const fetcher = async (path, options) => {
    calls.push([path, JSON.parse(options.body)])
    return Response.json({ ok: true })
  }
  await updateRemoteProfile(fetcher, 'lia', { system_prompt: 'Plan carefully', description: 'Planner' })
  assert.deepEqual(calls, [
    ['/api/profiles/lia/soul', { content: 'Plan carefully' }],
    ['/api/profiles/lia/description', { description: 'Planner' }],
  ])
})

test('fails closed on remote errors, unknown updates, and invalid names', async () => {
  const fetcher = async () => new Response('failure', { status: 503 })
  await assert.rejects(createRemoteProfile(fetcher, 'lia', {}), /503/)
  await assert.rejects(updateRemoteProfile(fetcher, '../lia', { description: 'x' }), /Invalid/)
  await assert.rejects(updateRemoteProfile(fetcher, 'lia', { unsupported: 'x' }), /Unsupported/)
})

test('remote requests use HTTPS and authenticate without exposing the token in the URL', async () => {
  let call
  const fetcher = createProfileFetcher('https://example.test/_profiles', 'private-token', async (url, options) => {
    call = { url, options }
    return Response.json({ profiles: [] })
  })
  await fetcher('/api/profiles', { method: 'GET' })
  assert.equal(call.url, 'https://example.test/_profiles/api/profiles')
  assert.equal(new Headers(call.options.headers).get('authorization'), 'Bearer private-token')
  assert.ok(!call.url.includes('private-token'))
  assert.throws(() => createProfileFetcher('http://example.test', 'token'), /HTTPS/)
  assert.throws(() => createProfileFetcher('https://example.test', ''), /token/)
})

test('preserves the existing provider when changing only a profile model', async () => {
  const calls = []
  const fetcher = async (path, options) => {
    calls.push([path, options.method, options.body && JSON.parse(options.body)])
    if (options.method === 'GET') {
      return Response.json({ profiles: [{ name: 'lia', model: 'old', provider: 'custom' }] })
    }
    return Response.json({ ok: true })
  }
  await updateRemoteProfile(fetcher, 'lia', { model: 'auto:smart' })
  assert.deepEqual(calls, [
    ['/api/profiles', 'GET', undefined],
    ['/api/profiles/lia/model', 'PUT', { model: 'auto:smart', provider: 'custom' }],
  ])
})

test('inherits the default auto model instead of attempting an incomplete model assignment', async () => {
  const calls = []
  const fetcher = async (path, options) => {
    calls.push([path, options.method, options.body && JSON.parse(options.body)])
    if (options.method === 'GET') return Response.json({
      profiles: [{ name: 'default', is_default: true, model: 'auto:smart', provider: 'custom' }],
    })
    return Response.json({ ok: true, name: 'lia', path: '/opt/data/profiles/lia', model_set: false })
  }
  await createRemoteProfile(fetcher, 'lia', { model: 'auto:smart' })
  assert.deepEqual(calls, [
    ['/api/profiles', 'GET', undefined],
    ['/api/profiles', 'POST', { name: 'lia', clone_from_default: true }],
  ])
})

test('does not create a profile for an unknown model without a provider', async () => {
  let posts = 0
  const fetcher = async (path, options) => {
    if (options.method === 'POST') posts++
    return Response.json({ profiles: [{ name: 'default', is_default: true, model: 'auto:smart' }] })
  }
  await assert.rejects(createRemoteProfile(fetcher, 'lia', { model: 'another' }), /provider/i)
  assert.equal(posts, 0)
})


test('tells the user to start Hermes Mini when remote profile requests are offline', async () => {
  const fetcher = async () => Response.json({
    error: 'Hermes Mini está desconectado. Inicie iniciar.bat na máquina do agente.',
    code: 'HERMES_MINI_OFFLINE',
  }, { status: 503 })

  await assert.rejects(
    createRemoteProfile(fetcher, 'lia', { model: 'auto:smart' }),
    /Hermes Mini.*inicie iniciar\\.bat/i,
  )
  await assert.rejects(
    createRemoteProfile(fetcher, 'lia', {}),
    /Hermes Mini.*inicie iniciar\\.bat/i,
  )
})
