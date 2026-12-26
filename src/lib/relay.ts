/** Live queries. In development the relay is part of the Vite server. */
const BASE = import.meta.env.DEV ? '' : 'https://easycard-api.0000886.xyz'

export class RelayError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

async function post<T>(path: string, body: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE}/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new RelayError('offline', '連不上查詢服務')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new RelayError(data?.code ?? 'upstream', data?.message ?? '查詢服務沒有正常回應')
  return data as T
}

export interface Captcha {
  image: string
  session: string
}

export const fetchCaptcha = () => post<Captcha>('session', {})

export async function submitQuery(body: { session: string; cardId: string; birthday: string; captcha: string; range: 'date3m' | 'date1y'; start: string; end: string }) {
  // See the note on tokens in relay/worker.ts.
  for (let attempt = 1; ; attempt++) {
    try {
      return await post<{ html: string; lost: boolean; trace: string }>('query', body)
    } catch (e) {
      if (!(e instanceof RelayError) || e.code !== 'token' || attempt === 6) throw e
    }
  }
}
