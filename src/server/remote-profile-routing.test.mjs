import test from 'node:test'
import assert from 'node:assert/strict'
import { remoteProfileBaseUrl } from './remote-profile-routing.ts'

test('routes named agent chat to the matching gateway profile', () => {
  assert.equal(
    remoteProfileBaseUrl('agent:main:ops-lia', true, 'https://agent.example/'),
    'https://agent.example/p/lia/v1',
  )
})

test('leaves normal chat on the default backend', () => {
  assert.equal(remoteProfileBaseUrl('main', true, 'https://agent.example'), undefined)
  assert.equal(remoteProfileBaseUrl('agent:main:ops-lia', false, 'https://agent.example'), undefined)
})

test('refuses malformed names and insecure endpoints', () => {
  assert.throws(() => remoteProfileBaseUrl('agent:main:ops-../x', true, 'https://agent.example'), /profile/i)
  assert.throws(() => remoteProfileBaseUrl('agent:main:ops-lia', true, 'http://agent.example'), /https/i)
})

