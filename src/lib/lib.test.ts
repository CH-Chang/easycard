import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analyzeMonth, guessMode, monthsOf, type Settings } from './analyze'
import { addMonths, monthEnd } from './dates'
import { demoHistory } from './demo'
import { mergeReports, stateOf } from './ledger'
import { CARD_LIMIT, rememberCard } from './cards'
import { parseChip } from './nfc'
import { parseHtml } from './parser'
import { PASSES, REGIONS } from './rules'
import { isNewer, readRelease } from './update'
import type { CardHistory, Transaction } from './types'

const FIXTURE = readFileSync('src/lib/result.fixture.html', 'utf8')
const settings: Settings = { city: '台北市', resident: false, tpass: true, overrides: {} }

function rides(provider: string, count: number, amount: number, extra: Partial<Transaction> = {}): Transaction[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${provider}${i}`,
    time: `2026-11-${String((i % 28) + 1).padStart(2, '0')} 08:00:00`,
    kind: '扣款',
    location: '測試',
    amount,
    balance: 100,
    tripCount: 0,
    tripAmount: 0,
    provider,
    ...extra,
  }))
}
const history = (...transactions: Transaction[]): CardHistory => ({
  start: '2026-11-01',
  end: '2026-12-25',
  exactPeriod: true,
  expiry: null,
  transactions,
})
const november = (rows: Transaction[], s: Partial<Settings> = {}) => analyzeMonth(history(...rows), '2026-11', { ...settings, ...s })
const amountOf = (r: ReturnType<typeof november>, id: string) => r.rebates.find((x) => x.scheme.id === id)?.amount

describe('parser', () => {
  it('reads every page, the period and the expiry date', () => {
    const h = parseHtml(FIXTURE)
    expect(h.transactions).toHaveLength(3)
    expect(h.transactions[0]).toMatchObject({ amount: 20, balance: -11, tripCount: 3, tripAmount: 1060, provider: '測試捷運' })
    expect([h.start, h.end, h.expiry]).toEqual(['2026-01-01', '2026-01-31', '2040-12-31'])
  })
  it('reports site messages, missing rows and changed columns', () => {
    const empty = '<div class="column_left"><p class="csp008"></p><div><h1>查無資料</h1></div></div>'
    expect(() => parseHtml(empty)).toThrow('查無資料')
    expect(() => parseHtml('<input id="cardIdInput" value="1234567890123456">')).toThrow(/診斷碼：len\d+-form1-card1-period0-exp0-pg0-tr0-td0$/)
    expect(() => parseHtml(FIXTURE.replace('<td>-11</td>', '<td>N/A</td>'))).toThrow('改版')
  })
})

describe('guessMode', () => {
  it.each([
    ['臺北捷運', '市政府', 30, 'metro'],
    ['首都客運', '307', 15, 'bus'],
    ['葛瑪蘭客運', '臺北轉運站', 143, 'intercity'],
    ['統聯客運', '台中', 20, 'bus'],
    ['臺灣鐵路', '板橋', 15, 'tra'],
    ['桃園大眾捷運', 'A1', 70, 'tymetro'],
    ['高雄捷運', '左營', 20, 'khmetro'],
    ['全家便利商店', '捷運店', 45, 'other'],
    ['YouBike', '', 10, 'bike'],
  ])('%s %s -> %s', (provider, location, amount, mode) => {
    expect(guessMode({ provider, location, amount })).toBe(mode)
  })
})

describe('rebates', () => {
  it('changes tier at exactly 11 and 31 bus rides', () => {
    expect(amountOf(november(rides('首都客運', 10, 15)), 'tpass-bus')).toBe(0)
    expect(amountOf(november(rides('首都客運', 11, 15)), 'tpass-bus')).toBe(25) // 24.75 up
    expect(amountOf(november(rides('首都客運', 30, 15)), 'tpass-bus')).toBe(68) // 67.5 up
    expect(amountOf(november(rides('首都客運', 31, 15)), 'tpass-bus')).toBe(140) // 139.5 up
  })
  it('matches the published intercity examples', () => {
    expect(amountOf(november(rides('統聯客運', 2, 803)), 'tpass-intercity')).toBe(241)
    expect(amountOf(november(rides('統聯客運', 4, 803)), 'tpass-intercity')).toBe(964)
  })
  it('uses the metro full-fare counter only when its ride count agrees', () => {
    const rows = rides('臺北捷運', 21, 20)
    rows[20] = { ...rows[20], tripCount: 21, tripAmount: 588 }
    expect(amountOf(november(rows), 'metro')).toBe(59)
    rows[20] = { ...rows[20], tripCount: 99 }
    expect(amountOf(november(rows), 'metro')).toBe(42)
  })
  it('caps TPASS at 2500 a month', () => {
    expect(amountOf(november(rides('統聯客運', 12, 803)), 'tpass-intercity')).toBe(2500)
  })
  it('reports the rebate as missed when not registered', () => {
    const r = november(rides('首都客運', 31, 15), { tpass: false })
    expect([r.rebateTotal, r.missedTotal, r.net]).toEqual([0, 140, 465])
  })
  it('ignores top-ups, pass purchases and free rides', () => {
    const r = november([
      ...rides('首都客運', 5, 0),
      ...rides('示範超商', 1, 500, { kind: '加值' }),
      ...rides('臺北捷運', 1, 1200, { kind: '購買定期票' }),
    ])
    expect([r.transit, r.rides, r.usesPass]).toEqual([0, 0, true])
  })
})

describe('usesPass', () => {
  it('does not mistake the 0 yuan tap when leaving a bus for a pass', () => {
    const r = november([...rides('首都客運', 12, 15), ...rides('首都客運', 12, 0)])
    expect([r.usesPass, r.rides]).toEqual([false, 12])
  })
  it('is true for a month of free taps only', () => {
    expect(november(rides('臺北捷運', 10, 0)).usesPass).toBe(true)
  })
})

describe('passes', () => {
  it('lists every city in exactly one region', () => {
    expect(REGIONS.flatMap((r) => r.cities).sort()).toEqual([...new Set(PASSES.flatMap((p) => p.cities))].sort())
  })
  it('compares a pass with fares after rebates', () => {
    const r = november(rides('臺北捷運', 50, 40)) // 2000, back 300 + 40
    expect(r.best).toMatchObject({ covered: 2000, saving: 460 })
    expect(r.best!.pass.id).toBe('north')
  })
  it('uses the resident price only for residents', () => {
    const rows = rides('台中捷運', 20, 30)
    expect(november(rows, { city: '台中市' }).passes.find((p) => p.pass.id === 'taichung')!.price).toBe(599)
    expect(november(rows, { city: '台中市', resident: true }).passes.find((p) => p.pass.id === 'taichung')!.price).toBe(299)
  })
})

describe('ledger', () => {
  const report = november(rides('首都客運', 31, 15))
  it('opens on the 25th and lasts one year', () => {
    const [e] = mergeReports([], '1234', [report])
    expect([e.opens, e.expires]).toEqual(['2026-12-25', '2027-12-24'])
    expect(['2026-12-24', '2026-12-25', '2027-12-24', '2027-12-25'].map((d) => stateOf(e, d))).toEqual(['waiting', 'ready', 'ready', 'expired'])
  })
  it('keeps claims on a new query, and drops corrected entries', () => {
    const [e] = mergeReports([], '1234', [report])
    const claimed = [{ ...e, claimedAt: '2026-12-26' }]
    expect(mergeReports(claimed, '1234', [report])[0].claimedAt).toBe('2026-12-26')
    expect(mergeReports([e], '1234', [november([])])).toEqual([])
    expect(mergeReports([e], '9999', [november([])])).toEqual([e])
  })
  it('leaves out unfinished months', () => {
    expect(mergeReports([], '1234', [{ ...report, complete: false }])).toEqual([])
  })
})

it('remembers cards newest first, without duplicates, and keeps their names', () => {
  const card = (id: string, birthday = '') => ({ id, birthday })
  expect(rememberCard([card('1'), card('2')], card('2', '0710'))).toEqual([card('2', '0710'), card('1')])
  expect(rememberCard([{ ...card('1'), name: '上班' }], { ...card('1'), queriedAt: '2026-12-26' })).toEqual([{ ...card('1'), name: '上班', queriedAt: '2026-12-26' }])
  expect(rememberCard(Array.from({ length: CARD_LIMIT }, (_, i) => card(String(i))), card('99'))).toHaveLength(CARD_LIMIT)
})

it('handles month arithmetic across years and leap days', () => {
  expect([addMonths('2026-12', 1), addMonths('2026-01', -1), monthEnd('2028-02')]).toEqual(['2027-01', '2025-12', '2028-02-29'])
})

it('builds a demo with a complete previous month', () => {
  const demo = demoHistory('2026-12-26')
  expect(monthsOf(demo)).toEqual(['2026-12', '2026-11', '2026-10', '2026-09'])
  expect(analyzeMonth(demo, '2026-11', settings).rebateTotal).toBeGreaterThan(100)
})

describe('update', () => {
  it('compares versions by number', () => {
    expect(isNewer('1.10.0', '1.9.9')).toBe(true)
    expect(isNewer('1.1.0', '1.1.0')).toBe(false)
    expect(isNewer('1.0.9', '1.1.0')).toBe(false)
    expect(isNewer('2.0.0', '1.9.9')).toBe(true)
  })

  const apk = { name: 'easycard-v1.2.0.apk', size: 10, digest: `sha256:${'a'.repeat(64)}`, browser_download_url: 'https://example.com/a.apk' }
  it('reads the APK and the bullet points before the first heading', () => {
    const release = readRelease({ tag_name: 'v1.2.0', body: '第二版\r\n\r\n- 甲\r\n- 乙\r\n\r\n## 安裝\r\n- 丙', assets: [{ ...apk, name: 'SHA256SUMS.txt' }, apk] })
    expect(release).toEqual({ version: '1.2.0', notes: ['甲', '乙'], url: apk.browser_download_url, size: 10, sha256: 'a'.repeat(64) })
  })

  it('ignores a release it cannot verify', () => {
    expect(readRelease({ tag_name: 'v1.2.0', assets: [{ ...apk, digest: null }] })).toBeNull()
    expect(readRelease({ tag_name: 'v1.2.0', assets: [] })).toBeNull()
    expect(readRelease({ tag_name: 'nightly', assets: [apk] })).toBeNull()
  })
})

describe('chip', () => {
  const chip = (id: string, balance: string) => `02${id}${'00'.repeat(30)}${balance}`
  // 2026-12-01 is day 1, month 12, year 46: 01011101 10000001.
  const pass = (bought: string, starts = '0000') => `02000000${bought}${starts}${'00'.repeat(18)}`

  it('reads the number and a signed balance', () => {
    expect(parseChip(chip('9122000011112222', 'f401'), '')).toEqual({ id: '9122000011112222', balance: 500 })
    expect(parseChip(chip('9122000011112222', 'e3ff'), pass('0000'))).toEqual({ id: '9122000011112222', balance: -29 })
  })

  it('counts 30 days from the start of the pass, or else from the purchase', () => {
    expect(parseChip(chip('9122000011112222', '0000'), pass('815d'))?.passEnd).toBe('2026-12-30')
    expect(parseChip(chip('9122000011112222', '0000'), pass('815d', '855d'))?.passEnd).toBe('2027-01-03')
  })

  it('rejects anything else', () => {
    expect(parseChip('0291220000', '')).toBeNull()
    expect(parseChip(chip('91220000abcd2222', '0000'), '')).toBeNull()
  })
})
