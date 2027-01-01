/**
 * Queries the EasyCard history page straight from the phone. Native requests are
 * not subject to CORS, and Android keeps the session cookies between them. In
 * `npm run dev` the same calls go through the Vite proxy.
 */
import { Capacitor, CapacitorCookies, CapacitorHttp, type HttpOptions } from '@capacitor/core'

const SITE = import.meta.env.VITE_SITE ?? 'https://masweb.easycard.com.tw'
const NATIVE = Capacitor.isNativePlatform()
const BASE = `${NATIVE ? SITE : location.origin}/CardSearch/`
const HEADERS = {
  'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.7',
  ...(NATIVE && {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    Referer: `${BASE}search`,
    Origin: SITE,
  }),
}

async function request(path: string, options: Partial<HttpOptions> = {}) {
  let response
  try {
    response = await CapacitorHttp.request({
      url: BASE + path,
      method: 'GET',
      connectTimeout: 20_000,
      readTimeout: 60_000,
      ...options,
      headers: { ...HEADERS, ...options.headers },
    })
  } catch {
    throw new Error('連不上悠遊卡網站，請檢查網路後再試')
  }
  if (response.status !== 200) throw new Error(`悠遊卡網站回應 ${response.status}，請稍後再試`)
  return response
}

export interface Captcha {
  image: string
  token: string
  /** Goes with every later request of the session. */
  csrf: string
}

// The cookies belong to a path of the site, which clearing by URL would miss.
const forgetSession = () => (NATIVE ? CapacitorCookies.clearAllCookies() : Promise.resolve())

/** Opens a new session; the site expires it after 10 minutes. */
export async function fetchCaptcha(): Promise<Captcha> {
  await forgetSession()
  const page = await request('search', { responseType: 'text' })
  const csrf = new DOMParser().parseFromString(String(page.data), 'text/html').querySelector('input[name="_csrf"]')?.getAttribute('value')
  if (!csrf) throw new Error('悠遊卡網站的查詢頁和預期不同，可能已改版')
  const { headers, data } = await request('captcha/image', { responseType: 'blob' })
  const token = Object.entries(headers).find(([name]) => name.toLowerCase() === 'x-captcha-token')?.[1]
  if (!token || !data) throw new Error('悠遊卡網站沒有回傳驗證碼，可能已改版')
  return { token, csrf, image: `data:image/png;base64,${String(data).replace(/\s/g, '')}` }
}

export interface Query {
  captcha: Captcha
  answer: string
  cardId: string
  birthday: string
  range: 'date3m' | 'date1y'
  start: string
  end: string
}

/** Returns the HTML of the result page. A captcha works for one call only. */
export async function submitQuery(q: Query): Promise<string> {
  const verify = await request('captcha/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': q.captcha.csrf },
    data: { captcha: q.answer, token: q.captcha.token },
  })
  let verdict: { success?: boolean; message?: string }
  try {
    verdict = typeof verify.data === 'string' ? JSON.parse(verify.data.trim()) : verify.data
  } catch {
    throw new Error('悠遊卡網站的驗證回應無法解讀，可能已改版')
  }
  if (!verdict.success) throw new Error(verdict.message || '驗證碼未通過')

  const rangeType = q.range === 'date3m' ? 'THREE_MONTH' : 'CUSTOM'
  const form = { _csrf: q.captcha.csrf, cardNo: q.cardId, birthday: q.birthday, rangeType, startDate: q.start, endDate: q.end, checkword: q.answer }
  const result = await request('search/result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: new URLSearchParams(form).toString(),
    responseType: 'text',
  })
  await forgetSession()
  return String(result.data)
}
