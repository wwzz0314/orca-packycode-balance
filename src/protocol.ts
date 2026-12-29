export {}

declare module 'orca' {
  interface PackyBalance {
    state: 'ok' | 'warning' | 'error' | 'unconfigured'
    balanceUsd: number | null
    quota: number | null
    dailyCostUsd: number | null
    queryCount: number | null
    updatedAt: string | null
    error: string | null
  }

  interface PluginRequests {
    'balance.get': { output: PackyBalance }
    'balance.refresh': { output: PackyBalance }
    'settings.save': { input: { userId: number }; output: { ok: true } }
    'token.save': { input: { token: string }; output: { ok: true } }
    'token.clear': { output: { ok: true } }
  }

  interface PluginPanelEvents {
    'balance.changed': PackyBalance
  }
}
