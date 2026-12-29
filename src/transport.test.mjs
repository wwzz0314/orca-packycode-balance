import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateProxy, requestPacky } from './transport.mjs'

test('accepts only a local credential-free HTTP proxy or a direct connection', () => {
  assert.equal(validateProxy(''), null)
  assert.equal(validateProxy('http://127.0.0.1:7900').port, '7900')
  for (const value of ['http://remote.example:7900', 'https://127.0.0.1:7900', 'http://user:pass@localhost:7900', 'http://localhost:7900/path']) {
    assert.throws(() => validateProxy(value))
  }
})

test('reports an unavailable proxy without exposing request headers', async () => {
  await assert.rejects(requestPacky('http://127.0.0.1:1', { Authorization: 'Bearer test-secret' }), (error) => {
    assert.match(error.message, /代理连接失败/)
    assert.doesNotMatch(error.message, /test-secret/)
    return true
  })
})
