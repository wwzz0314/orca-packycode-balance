import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'

const TARGET = 'www.packyapi.ai'
const TIMEOUT = 15000

export function validateProxy(value) {
  if (!value.trim()) return null
  let proxy
  try {
    proxy = new URL(value)
  } catch {
    throw new Error('HTTP 代理地址无效，请使用 http://127.0.0.1:7897 或留空。')
  }
  if (proxy.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(proxy.hostname) || proxy.username || proxy.password || proxy.pathname !== '/' || proxy.search || proxy.hash) {
    throw new Error('HTTP 代理必须是本地地址，且不能包含凭据或路径。')
  }
  return proxy
}

export async function requestPacky(proxyUrl, headers) {
  const proxy = validateProxy(proxyUrl)
  if (!proxy) {
    try {
      const response = await fetch(`https://${TARGET}/api/user/self`, {
        redirect: 'error', signal: AbortSignal.timeout(TIMEOUT), headers
      })
      return { status: response.status, body: await response.text() }
    } catch (error) {
      const code = error?.cause?.code || error?.name || 'unknown'
      throw new Error(`直连 Packy 失败（${code}），请检查插件的 HTTP 代理设置。`)
    }
  }

  return new Promise((resolve, reject) => {
    let request
    let socket
    const timer = setTimeout(() => {
      request?.destroy()
      socket?.destroy()
      reject(new Error('Packy 代理连接超时，请检查代理地址和连接。'))
    }, TIMEOUT)
    const fail = (error) => {
      clearTimeout(timer)
      socket?.destroy()
      reject(new Error(`Packy 代理连接失败（${error.code || error.message}），请检查 HTTP 代理设置。`))
    }
    const connect = http.request({ hostname: proxy.hostname.replace(/^\[|\]$/g, ''), port: proxy.port || 80, method: 'CONNECT', path: `${TARGET}:443` })
    connect.on('error', fail)
    connect.on('connect', (response, tunnel, head) => {
      socket = tunnel
      if (response.statusCode !== 200 || head.length) {
        fail(new Error(`proxy CONNECT HTTP ${response.statusCode}`))
        return
      }
      const secure = tls.connect({ socket: tunnel, servername: TARGET, rejectUnauthorized: true })
      socket = secure
      secure.on('error', fail)
      const agent = new https.Agent({ keepAlive: false })
      agent.createConnection = () => secure
      request = https.request({ hostname: TARGET, path: '/api/user/self', method: 'GET', headers, agent }, (result) => {
        let body = ''
        result.setEncoding('utf8')
        result.on('data', (chunk) => {
          body += chunk
          if (body.length > 1024 * 1024) result.destroy(new Error('Response too large'))
        })
        result.on('error', fail)
        result.on('end', () => { clearTimeout(timer); resolve({ status: result.statusCode, body }) })
      })
      request.on('error', fail)
      request.end()
    })
    connect.end()
  })
}
