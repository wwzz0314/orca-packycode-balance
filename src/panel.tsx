import {
  atom,
  Badge,
  Button,
  Card,
  Heading,
  Input,
  plugin,
  read,
  Row,
  set,
  settings,
  Spinner,
  Stack,
  Text,
  type PanelContext
} from 'orca'

import './protocol'

type Balance = import('orca').PackyBalance

const balance = atom<Balance | null>(null)
const token = atom('token', '', { persist: 'memory' })
const userId = atom('user-id', '')
const message = atom<string | null>(null)
const busy = atom('busy', false)

function formatUsd(value: number | null): string {
  return value === null ? '—' : `$${value.toFixed(2)}`
}

async function refresh(): Promise<void> {
  set(busy, true)
  set(message, null)
  try {
    const answer = await plugin.request('balance.refresh')
    set(balance, answer)
  } catch (error) {
    set(message, error instanceof Error ? error.message : String(error))
  } finally {
    set(busy, false)
  }
}

async function saveToken(): Promise<void> {
  const value = read(token).trim()
  if (!value) {
    set(message, '请先粘贴 Packy 系统访问令牌。')
    return
  }
  const parsedUserId = Number(read(userId).trim())
  if (!Number.isInteger(parsedUserId) || parsedUserId <= 0) {
    set(message, '请输入大于零的 Packy 用户 ID。')
    return
  }
  await plugin.request('settings.save', { userId: parsedUserId })
  await plugin.request('token.save', { token: value })
  set(token, '')
  set(message, '令牌已保存在 Orca 加密存储中。')
  await refresh()
}

async function clearToken(): Promise<void> {
  await plugin.request('token.clear')
  set(balance, null)
  set(message, '令牌已清除。')
}

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('balance.changed', (payload) => set(balance, payload)))
  void settings.get('user_id').then((value) => {
    if (typeof value === 'number' && value > 0) set(userId, String(value))
  })
  void plugin.request('balance.get').then((answer) => set(balance, answer))
  void plugin.request('balance.refresh').then((answer) => set(balance, answer))
}

export default function Panel() {
  const current = read(balance)
  const isBusy = read(busy)
  const statusTone = current?.state === 'error' ? 'danger' : current?.state === 'warning' ? 'warning' : current?.state === 'ok' ? 'success' : 'neutral'
  return (
    <Stack gap="md">
      <Row justify="between" align="center">
        <Heading level={2}>PackyCode 余额</Heading>
        <Badge tone={statusTone}>{current ? formatUsd(current.balanceUsd) : '—'}</Badge>
      </Row>

      {isBusy ? <Spinner label="正在刷新余额" /> : null}
      {current?.error ? <Text tone="danger">{current.error}</Text> : null}
      {read(message) ? <Text tone="accent">{read(message)}</Text> : null}

      <Card title="连接设置" description="令牌保存在 Orca 加密存储中。">
        <Stack gap="sm">
          <Input label="Packy 系统访问令牌" type="password" value={read(token)} placeholder="粘贴令牌" onChange={(value) => set(token, value)} />
          <Input label="Packy 用户 ID" value={read(userId)} placeholder="数字用户 ID" onChange={(value) => set(userId, value)} />
          <Row gap="sm">
            <Button onPress={saveToken} disabled={isBusy} icon="check">保存令牌</Button>
            <Button variant="ghost" onPress={clearToken} disabled={isBusy}>清除令牌</Button>
          </Row>
          <Text muted size="xs">在 Packy 控制台的浏览器开发者工具中输入 JSON.parse(localStorage.user).id 获取用户 ID。</Text>
        </Stack>
      </Card>

      <Card title="账户余额">
        <Stack gap="xs">
          <Row justify="between"><Text muted>剩余余额（美元）</Text><Text weight="semibold">{formatUsd(current?.balanceUsd ?? null)}</Text></Row>
          <Row justify="between"><Text muted>剩余额度（内部单位）</Text><Text weight="semibold">{current?.quota === null || current?.quota === undefined ? '—' : current.quota.toLocaleString()}</Text></Row>
          <Text muted size="xs">内部额度不是模型 Token 数；500,000 额度按 $1 换算。</Text>
          <Row justify="between"><Text muted>上次更新</Text><Text muted>{current?.updatedAt ? new Date(current.updatedAt).toLocaleString() : '—'}</Text></Row>
        </Stack>
      </Card>

      <Button onPress={refresh} disabled={isBusy} icon="refresh">立即刷新</Button>
      <Text muted size="xs">状态栏按 Orca 设置中的刷新间隔自动更新。</Text>
    </Stack>
  )
}
