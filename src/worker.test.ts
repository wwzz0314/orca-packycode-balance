import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from './worker'

test('reports an unconfigured state without leaking a token', async () => {
  const host = mockHost({ settings: { user_id: 0 }, secrets: {} })
  const worker = await mountWorker(main, { host })
  const result = await worker.request('balance.refresh')
  assert.equal(result.state, 'unconfigured')
  assert.match(result.error ?? '', /系统访问令牌和数字用户 ID/)
  assert.deepEqual(host.data().secrets, {})
  await worker.deactivate()
})

test('stores the token through the encrypted secret API', async () => {
  const host = mockHost({ settings: { user_id: 0 }, secrets: {} })
  const worker = await mountWorker(main, { host })
  assert.deepEqual(await worker.request('token.save', { token: 'packy-test-token' }), { ok: true })
  assert.deepEqual(host.data().secrets, { packy_auth_token: 'packy-test-token' })
  await worker.deactivate()
})

test('stores the Packy user id as a setting', async () => {
  const host = mockHost({ settings: { user_id: 0 }, secrets: {} })
  const worker = await mountWorker(main, { host })
  assert.deepEqual(await worker.request('settings.save', { userId: 12345 }), { ok: true })
  assert.equal(host.data().settings.user_id, 12345)
  await worker.deactivate()
})
