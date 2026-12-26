/**
 * Stateless relay to the EasyCard history page, which sends no CORS headers.
 * It stores and logs nothing: the upstream cookies travel back to the browser
 * as an opaque `session` string and return with the query.
 */
const UPSTREAM = 'https://ezweb.easycard.com.tw/search'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export interface Env {
  ALLOWED_ORIGINS: string
}

interface Session {
  cookie: string
  token: string
}

class RelayError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

const invalid = (message: string) => new RelayError(400, 'invalid', message)

function mergeCookies(cookie: string, response: Response): string {
  const jar = new Map(
    cookie
      .split('; ')
      .filter(Boolean)
      .map((c) => [c.slice(0, c.indexOf('=')), c] as const),
  )
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0].trim()
    jar.set(pair.slice(0, pair.indexOf('=')), pair)
  }
  return [...jar.values()].join('; ')
}

/** Names only, for bug reports. */
const cookieNames = (r: Response) => r.headers.getSetCookie().map((c) => c.slice(0, c.indexOf('='))).join('+') || 'none'

async function upstream(path: string, cookie: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('User-Agent', UA)
  headers.set('Accept-Language', 'zh-TW,zh;q=0.9,en;q=0.7')
  headers.set('Referer', `${UPSTREAM}/CardSearch.php`)
  if (init.method === 'POST') headers.set('Origin', new URL(UPSTREAM).origin)
  if (cookie) headers.set('Cookie', cookie)
  let response: Response
  try {
    response = await fetch(`${UPSTREAM}/${path}`, { ...init, headers, signal: AbortSignal.timeout(45_000) })
  } catch {
    throw new RelayError(502, 'upstream', '連不上悠遊卡網站，請稍後再試')
  }
  if (!response.ok) throw new RelayError(502, 'upstream', `悠遊卡網站回應 ${response.status}，請稍後再試`)
  return response
}

function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (const b of bytes) text += String.fromCharCode(b)
  return btoa(text)
}

async function startSession() {
  const page = await upstream('CardSearch.php', '')
  await page.body?.cancel()
  let cookie = mergeCookies('', page)
  const captcha = await upstream('captcha.php', cookie)
  cookie = mergeCookies(cookie, captcha)
  const token = captcha.headers.get('X-Captcha-Token')
  const type = captcha.headers.get('Content-Type') ?? ''
  if (!token || !type.startsWith('image/'))
    throw new RelayError(502, 'upstream', '悠遊卡網站沒有回傳驗證碼，可能已改版')
  const image = toBase64(new Uint8Array(await captcha.arrayBuffer()))
  const session: Session = { cookie, token }
  return { image: `data:${type};base64,${image}`, session: btoa(JSON.stringify(session)) }
}

function readSession(value: unknown): Session {
  try {
    const s = JSON.parse(atob(String(value))) as Session
    if (typeof s.cookie === 'string' && typeof s.token === 'string' && !/[\r\n]/.test(s.cookie)) return s
  } catch {
    // reported below
  }
  throw invalid('查詢階段無效，請重新取得驗證碼')
}

async function query(body: Record<string, unknown>) {
  const session = readSession(body.session)
  const cardId = String(body.cardId ?? '')
  const birthday = String(body.birthday ?? '')
  const answer = String(body.captcha ?? '').trim()
  const start = String(body.start ?? '')
  const end = String(body.end ?? '')
  const range = String(body.range ?? '')
  const date = /^\d{4}-\d{2}-\d{2}$/
  if (!/^\d{1,16}$/.test(cardId)) throw invalid('卡號必須是 16 碼以內的數字')
  if (!/^(\d{4})?$/.test(birthday)) throw invalid('生日請填月日四碼')
  if (!/^\S{1,10}$/.test(answer)) throw invalid('請輸入驗證碼')
  if (range !== 'date3m' && range !== 'date1y') throw invalid('查詢期間不正確')
  if (!date.test(start) || !date.test(end) || start > end) throw invalid('查詢日期不正確')

  const verify = await upstream('captcha_verify.php', session.cookie, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ captcha: answer, token: session.token }),
  })
  const cookie = mergeCookies(session.cookie, verify)
  let verdict: { success?: boolean; message?: string }
  try {
    verdict = JSON.parse((await verify.text()).trim())
  } catch {
    throw new RelayError(502, 'upstream', '悠遊卡網站的驗證回應無法解讀')
  }
  // The site ties a session to one IP address, and Cloudflare may leave from another
  // one. It then answers with an empty session, while the original one stays valid
  // on its own address, so the browser sends the same query again with the old cookie.
  if (!verdict.success && verdict.message === 'Token無效') throw new RelayError(409, 'token', '驗證碼已失效，請重新輸入')
  if (!verdict.success) throw new RelayError(422, 'captcha', verdict.message || '驗證碼未通過')

  const form = { Cont: 'Cont', card_id: cardId, birthday, date: range, START_DATE: start, END_DATE: end, checkword: answer }
  for (let attempt = 1; ; attempt++) {
    const result = await upstream('CardSearch.php', cookie, { method: 'POST', body: new URLSearchParams(form) })
    const lost = result.headers.getSetCookie().some((c) => c.startsWith('PHPSESSID='))
    if (!lost || attempt === 5) {
      const trace = `v:${cookieNames(verify)}-q:${cookieNames(result)}-n${attempt}-r${result.redirected ? 1 : 0}`
      return { html: await result.text(), lost, trace }
    }
    await result.body?.cancel()
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? ''
    const allowed = env.ALLOWED_ORIGINS.split(',').includes(origin)
    const headers: Record<string, string> = { 'Cache-Control': 'no-store', Vary: 'Origin' }
    if (allowed) {
      headers['Access-Control-Allow-Origin'] = origin
      headers['Access-Control-Allow-Headers'] = 'Content-Type'
      headers['Access-Control-Allow-Methods'] = 'POST'
      headers['Access-Control-Max-Age'] = '86400'
    }
    const json = (data: unknown, status = 200) => Response.json(data, { status, headers })

    if (!allowed) return json({ code: 'forbidden', message: '不允許的來源' }, 403)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return json({ code: 'method', message: '只接受 POST' }, 405)
    try {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/session') return json(await startSession())
      if (pathname === '/api/query') {
        const body = await request.json().catch(() => null)
        if (!body || typeof body !== 'object') throw invalid('請求格式不正確')
        return json(await query(body as Record<string, unknown>))
      }
      return json({ code: 'not_found', message: '沒有這個路徑' }, 404)
    } catch (e) {
      if (e instanceof RelayError) return json({ code: e.code, message: e.message }, e.status)
      return json({ code: 'internal', message: '中繼服務發生錯誤' }, 500)
    }
  },
}
