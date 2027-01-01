import { beforeEach, expect, it, vi } from 'vitest'
import { fetchCaptcha, submitQuery } from './easycard'
import { parseHtml } from './parser'

const { http } = vi.hoisted(() => ({ http: vi.fn() }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false }, CapacitorCookies: {}, CapacitorHttp: { request: http } }))

const PAGE = '<form name="form1"><input type="hidden" name="_csrf" value="abc-1"/><input type="hidden" name="_csrf" value="abc-1"/></form>'
const answer = (data: unknown, headers = {}) => ({ status: 200, data, headers })
const paths = () => http.mock.calls.map(([o]) => new URL(o.url).pathname)
beforeEach(() => http.mockReset())

const query = { captcha: { image: '', token: 't', csrf: 'abc-1' }, answer: '1234', cardId: '1234567890123456', birthday: '0710', range: 'date3m', start: '2026-09-30', end: '2026-12-31' } as const

it('takes the form token from the page, then the captcha', async () => {
  http.mockResolvedValueOnce(answer(PAGE)).mockResolvedValueOnce(answer('iVBO\nRw', { 'x-captcha-token': 't' }))
  expect(await fetchCaptcha()).toEqual({ token: 't', csrf: 'abc-1', image: 'data:image/png;base64,iVBORw' })
  expect(paths()).toEqual(['/CardSearch/search', '/CardSearch/captcha/image'])
})

it('says so when the page has changed', async () => {
  http.mockResolvedValueOnce(answer('<p>維護中</p>'))
  await expect(fetchCaptcha()).rejects.toThrow('改版')
})

it('sends the fields of the official form', async () => {
  http.mockResolvedValueOnce(answer('{"success":true}')).mockResolvedValueOnce(answer('<html>'))
  await submitQuery(query)
  expect(paths()).toEqual(['/CardSearch/captcha/verify', '/CardSearch/search/result'])
  expect(http.mock.calls[0][0].headers['X-XSRF-TOKEN']).toBe('abc-1')
  expect(Object.fromEntries(new URLSearchParams(http.mock.calls[1][0].data))).toEqual({
    _csrf: 'abc-1', cardNo: '1234567890123456', birthday: '0710', rangeType: 'THREE_MONTH', startDate: '2026-09-30', endDate: '2026-12-31', checkword: '1234',
  })
})

it('never sends the card number after a wrong captcha', async () => {
  http.mockResolvedValueOnce(answer({ success: false, message: '驗證碼未通過' }))
  await expect(submitQuery(query)).rejects.toThrow('驗證碼未通過')
  expect(http).toHaveBeenCalledOnce()
})

it('reads the error the site puts in an alert', () => {
  expect(() => parseHtml('<div class="column_left"></div><script>alert("請輸入正確起迄日期"); alert("圖形驗證未通過");</script>')).toThrow('悠遊卡官網回覆：圖形驗證未通過')
})
