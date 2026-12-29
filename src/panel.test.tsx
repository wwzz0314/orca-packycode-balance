import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'

test('renders an unconfigured Packy balance panel', async () => {
  const host = mockHost({
    settings: { user_id: 0 },
    secrets: {},
    requests: {
      'balance.get': {
        state: 'unconfigured',
        balanceUsd: null,
        quota: null,
        dailyCostUsd: null,
        queryCount: null,
        updatedAt: null,
        error: '请先设置 Packy 系统访问令牌和数字用户 ID。'
      },
      'balance.refresh': {
        state: 'unconfigured',
        balanceUsd: null,
        quota: null,
        dailyCostUsd: null,
        queryCount: null,
        updatedAt: null,
        error: '请先设置 Packy 系统访问令牌和数字用户 ID。'
      },
      'token.save': { ok: true },
      'token.clear': { ok: true }
    }
  })
  const view = await mount(panel, { host })
  assert.equal(view.find({ role: 'status' })?.text, '—')
  assert.ok(view.find({ text: /请先设置 Packy/ }))
  await view.unmount()
})
