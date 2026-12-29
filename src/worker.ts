import type { OrcaWorkerApi } from 'orca/worker'

import './protocol'
import { requestPacky } from './transport.mjs'

const SECRET_TOKEN = 'packy_auth_token'
const STORAGE_BALANCE = 'last_balance'
const STORAGE_ALERT_STATE = 'last_alert_state'
const STATUS_ID = 'packy-balance-status'
const QUOTA_TO_USD = 500000

type Balance = import('orca').PackyBalance
type Settings = {
  proxy_url?: string
  user_id?: number
  refresh_interval_seconds?: number
  alert_threshold_usd?: number
}

let refreshTimer: ReturnType<typeof setInterval> | null = null
let refreshInFlight: Promise<Balance> | null = null

function emptyBalance(state: Balance['state'], error: string | null = null): Balance {
  return {
    state,
    balanceUsd: null,
    quota: null,
    dailyCostUsd: null,
    queryCount: null,
    updatedAt: null,
    error
  }
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function extractData(payload: any): any {
  return payload?.data ?? payload ?? {}
}

async function getSettings(orca: OrcaWorkerApi): Promise<Settings> {
  return (await orca.settings.get()) as Settings
}

async function readCachedBalance(orca: OrcaWorkerApi): Promise<Balance> {
  const value = await orca.storage.get(STORAGE_BALANCE)
  return value && typeof value === 'object' ? value as Balance : emptyBalance('unconfigured')
}

async function fetchBalance(orca: OrcaWorkerApi): Promise<Balance> {
  const token = await orca.secrets.get(SECRET_TOKEN)
  const settings = await getSettings(orca)
  const userId = numberOrNull(settings.user_id)
  if (!token || !userId || userId <= 0) {
    return emptyBalance('unconfigured', '请先设置 Packy 系统访问令牌和数字用户 ID。')
  }

  const response = await requestPacky(settings.proxy_url ?? 'http://127.0.0.1:7897', {
      Authorization: `Bearer ${token}`,
      'New-Api-User': String(userId),
      accept: 'application/json, text/plain, */*'
  })
  let payload: any
  try {
    payload = JSON.parse(response.body)
  } catch {
    throw new Error(`Packy 接口返回了非 JSON 数据（HTTP ${response.status}）。`)
  }
  if (response.status < 200 || response.status >= 300 || payload?.success === false) {
    throw new Error(payload?.message || `Packy 接口请求失败（HTTP ${response.status}）。`)
  }

  const data = extractData(payload)
  const quota = numberOrNull(data?.quota)
  if (quota === null || quota < 0) throw new Error('Packy 接口未返回有效额度。')
  const balanceUsd = quota === null ? null : quota / QUOTA_TO_USD
  return {
    state: balanceUsd !== null && balanceUsd <= (settings.alert_threshold_usd ?? 5) ? 'warning' : 'ok',
    balanceUsd,
    quota,
    dailyCostUsd: null,
    queryCount: null,
    updatedAt: new Date().toISOString(),
    error: null
  }
}

async function publish(orca: OrcaWorkerApi, balance: Balance): Promise<Balance> {
  await orca.storage.set(STORAGE_BALANCE, balance)
  const tone = balance.state === 'error' ? 'danger' : balance.state === 'warning' ? 'warning' : balance.state === 'ok' ? 'success' : 'neutral'
  const text = balance.balanceUsd === null ? 'Packy —' : `Packy $${balance.balanceUsd.toFixed(2)}`
  await orca.host.call('statusBar.update', { id: STATUS_ID, text, tone, tooltip: balance.error || 'PackyCode 余额' })
  orca.panels.post('balance.changed', balance)

  const previous = await orca.storage.get(STORAGE_ALERT_STATE)
  if (balance.state === 'warning' && previous !== 'warning') {
    await orca.host.call('notifications.show', {
      title: 'PackyCode 余额不足',
      body: balance.balanceUsd === null ? '请检查 Packy 余额。' : `剩余余额：$${balance.balanceUsd.toFixed(2)}`
    })
  }
  await orca.storage.set(STORAGE_ALERT_STATE, balance.state)
  return balance
}

async function refresh(orca: OrcaWorkerApi): Promise<Balance> {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    try {
      return await publish(orca, await fetchBalance(orca))
    } catch (error) {
      const cached = await readCachedBalance(orca)
      const failed = { ...cached, state: 'error' as const, error: error instanceof Error ? error.message : String(error) }
      return publish(orca, failed)
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

function schedule(orca: OrcaWorkerApi): void {
  if (refreshTimer) clearInterval(refreshTimer)
  void refresh(orca)
  void getSettings(orca).then((settings) => {
    const interval = Math.max(60, Number(settings.refresh_interval_seconds) || 300) * 1000
    refreshTimer = setInterval(() => void refresh(orca), interval)
  })
}

export default function activate(orca: OrcaWorkerApi): void {
  orca.panels.handle('balance.get', () => readCachedBalance(orca))
  orca.panels.handle('balance.refresh', () => refresh(orca))
  orca.panels.handle('settings.save', async ({ userId }) => {
    if (!Number.isInteger(userId) || userId <= 0) throw new Error('用户 ID 必须为正整数。')
    await orca.settings.set('user_id', userId)
    return { ok: true as const }
  })
  orca.panels.handle('token.save', async ({ token }) => {
    const value = token.trim()
    if (!value) throw new Error('令牌不能为空。')
    await orca.secrets.set(SECRET_TOKEN, value)
    await publish(orca, emptyBalance('unconfigured'))
    return { ok: true as const }
  })
  orca.panels.handle('token.clear', async () => {
    await orca.secrets.delete(SECRET_TOKEN)
    await publish(orca, emptyBalance('unconfigured'))
    return { ok: true as const }
  })
  orca.commands.register('packy.refresh', () => refresh(orca))
  schedule(orca)
}

export function deactivate(): void {
  if (refreshTimer) clearInterval(refreshTimer)
  refreshTimer = null
}
