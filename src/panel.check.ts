import { defineCheck } from 'orca/testing'

export default defineCheck({
  fresh: {},
  low: {
    requests: {
      'balance.get': {
        state: 'warning',
        balanceUsd: 1.25,
        quota: 625000,
        dailyCostUsd: null,
        queryCount: null,
        updatedAt: '2026-11-12T00:00:00.000Z',
        error: null
      },
      'balance.refresh': {
        state: 'warning',
        balanceUsd: 1.25,
        quota: 625000,
        dailyCostUsd: null,
        queryCount: null,
        updatedAt: '2026-11-12T00:00:00.000Z',
        error: null
      }
    }
  }
})
