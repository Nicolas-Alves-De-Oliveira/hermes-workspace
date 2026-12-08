import test from 'node:test'
import assert from 'node:assert/strict'
import { createRemoteProfile, updateRemoteProfile } from './remote-profiles.ts'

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

