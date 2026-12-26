import { addDays, addMonths, monthEnd, monthStart } from './dates'
import { PASSES, SCHEMES, TPASS_CAP, type Pass, type Scheme } from './rules'
import type { CardHistory, Mode, Transaction } from './types'

export type Overrides = Record<string, Mode>

export interface Settings {
  city: string
  resident: boolean
  tpass: boolean
  /** Registration date; rides count from the next day. Empty means always. */
  tpassSince: string
  overrides: Overrides
}

const BUS =
  /客運|公車|巴士|大都會|台北汽車|臺北汽車|捷運公車/
/** Operators whose EasyCard fares are mostly long distance above this price. */
const LONG_DISTANCE = /國光|統聯|葛瑪蘭|和欣|阿羅哈|首都之星/
const LONG_DISTANCE_FARE = 90

export function guessMode(t: Pick<Transaction, 'provider' | 'location' | 'amount'>): Mode {
  const text = `${t.provider} ${t.location}`.replaceAll('臺', '台')
  if (/youbike|微笑單車|公共自行車/i.test(text)) return 'bike'
  if (/停車|超商|商店|便利/.test(text)) return 'other'
  if (BUS.test(text)) return LONG_DISTANCE.test(text) && t.amount >= LONG_DISTANCE_FARE ? 'intercity' : 'bus'
  if (/台鐵|台灣鐵路|鐵路局/.test(text)) return 'tra'
  if (/桃園捷運|桃園大眾捷運|桃捷|機場捷運/.test(text)) return 'tymetro'
  if (/台中捷運|台中大眾捷運|中捷/.test(text)) return 'tcmetro'
  if (/高雄捷運|高捷|高雄輕軌/.test(text)) return 'khmetro'
  if (/淡海|安坑|新北捷運|新北大眾捷運/.test(text)) return /環狀/.test(text) ? 'metro' : 'ntmetro'
  if (/捷運/.test(text)) return 'metro'
  return 'other'
}

export const modeOf = (t: Transaction, overrides: Overrides): Mode => overrides[t.provider] ?? guessMode(t)

export const isTopUp = (t: Transaction) => /加值|退費|退款|回饋/.test(t.kind)
export const isPass = (t: Transaction) => /月票|定期票|都會通|TPASS/i.test(`${t.kind} ${t.location}`)
const isSpending = (t: Transaction) => !isTopUp(t) && !isPass(t)

export interface Rebate {
  scheme: Scheme
  rides: number
  /** Fares the percentage applies to. */
  base: number
  percent: number
  amount: number
  /** TPASS rebate that is lost because the card is not registered. */
  missed: boolean
  next: { rides: number; percent: number } | null
  opens: string
  /** Last day to claim. */
  expires: string
}

export interface PassOption {
  pass: Pass
  price: number
  /** Fares the pass would replace. */
  covered: number
  /** Positive when buying the pass is cheaper than paying per ride. */
  saving: number
}

export interface MonthReport {
  month: string
  /** The queried period covers the whole month. */
  complete: boolean
  transactions: Transaction[]
  byMode: { mode: Mode; rides: number; spend: number }[]
  daily: { date: string; amount: number; rides: number }[]
  transit: number
  rides: number
  rebates: Rebate[]
  rebateTotal: number
  missedTotal: number
  net: number
  passes: PassOption[]
  best: PassOption | null
  /** The month has a pass purchase or several free rides. */
  usesPass: boolean
}

function rebateDates(scheme: Scheme, month: string) {
  const following = addMonths(month, 1)
  const opens = `${following}-${String(scheme.openDay).padStart(2, '0')}`
  const expires =
    scheme.expires === 'next-jan-31'
      ? `${Number(month.slice(0, 4)) + 1}-01-31`
      : addDays(`${addMonths(following, scheme.expires.months)}-${opens.slice(8)}`, -1)
  return { opens, expires }
}

function computeRebate(scheme: Scheme, month: string, rows: Transaction[], settings: Settings): Rebate {
  const registered = settings.tpass && (!settings.tpassSince || settings.tpassSince < monthEnd(month))
  const counted =
    scheme.tpass && registered && settings.tpassSince
      ? rows.filter((t) => t.time.slice(0, 10) > settings.tpassSince)
      : rows
  const rides = counted.length
  let base = counted.reduce((sum, t) => sum + t.amount, 0)
  if (scheme.id === 'metro') {
    // Taipei Metro counts full fares, before transfer discounts. The card's own
    // counter has that figure; trust it only when its ride count agrees.
    const last = rows.reduce<Transaction | null>((a, t) => (!a || t.time > a.time ? t : a), null)
    if (last && last.tripCount === rides && last.tripAmount >= base) base = last.tripAmount
  }
  let percent = 0
  let amount = 0
  let next: Rebate['next'] = null
  if (scheme.step) {
    amount = Math.floor(base / scheme.step.spend) * scheme.step.reward
  } else {
    percent = scheme.tiers?.findLast((t) => rides >= t.rides)?.percent ?? 0
    const upcoming = scheme.tiers?.find((t) => rides < t.rides)
    next = upcoming ? { rides: upcoming.rides - rides, percent: upcoming.percent } : null
    // Work in integers so 0.15 * 100 style float error cannot change rounding.
    amount = Math[scheme.rounding]((base * percent) / 100)
  }
  return { scheme, rides, base, percent, amount, missed: Boolean(scheme.tpass && !registered), next, ...rebateDates(scheme, month) }
}

export function analyzeMonth(history: CardHistory, month: string, settings: Settings): MonthReport {
  const transactions = history.transactions.filter((t) => t.time.startsWith(month))
  const spending = transactions.filter(isSpending)
  const tagged = spending.map((t) => ({ t, mode: modeOf(t, settings.overrides) }))
  const paid = tagged.filter(({ t }) => t.amount > 0)
  const paidRides = paid.filter(({ mode }) => mode !== 'other')

  const groups = new Map<Mode, { mode: Mode; rides: number; spend: number }>()
  for (const { t, mode } of paid) {
    const g = groups.get(mode) ?? { mode, rides: 0, spend: 0 }
    g.rides += 1
    g.spend += t.amount
    groups.set(mode, g)
  }
  const byMode = [...groups.values()].sort((a, b) => b.spend - a.spend)

  const rebates = SCHEMES.map((s) =>
    computeRebate(s, month, paid.filter(({ mode }) => mode === s.mode).map(({ t }) => t), settings),
  ).filter((r) => r.rides > 0)
  // The cap is shared by every TPASS rebate on the card.
  let left = TPASS_CAP
  for (const r of rebates)
    if (r.scheme.tpass) {
      r.amount = Math.min(r.amount, left)
      left -= r.amount
    }

  const sum = (list: Rebate[]) => list.reduce((total, r) => total + r.amount, 0)
  const rebateTotal = sum(rebates.filter((r) => !r.missed))
  const transit = paidRides.reduce((total, { t }) => total + t.amount, 0)
  const net = transit - rebateTotal

  const passes = PASSES.filter((p) => p.cities.includes(settings.city))
    .map((pass): PassOption => {
      const price = settings.resident && pass.resident ? pass.resident.price : pass.price
      const covered = byMode.filter((m) => pass.modes.includes(m.mode)).reduce((s, m) => s + m.spend, 0)
      // Rides a pass covers no longer earn rebates, so compare against fares after rebates.
      const lost = sum(rebates.filter((r) => !r.missed && pass.modes.includes(r.scheme.mode)))
      return { pass, price, covered, saving: covered - lost - price }
    })
    .sort((a, b) => b.saving - a.saving)

  const daily = []
  for (let date = monthStart(month); date <= monthEnd(month); date = addDays(date, 1)) {
    const rows = paidRides.filter(({ t }) => t.time.startsWith(date))
    daily.push({ date, rides: rows.length, amount: rows.reduce((s, { t }) => s + t.amount, 0) })
  }

  const freeRides = tagged.filter(({ t, mode }) => t.amount === 0 && mode !== 'other').length
  return {
    month,
    complete: history.start <= monthStart(month) && history.end >= monthEnd(month),
    transactions,
    byMode,
    daily,
    transit,
    rides: paidRides.length,
    rebates,
    rebateTotal,
    missedTotal: sum(rebates.filter((r) => r.missed)),
    net,
    passes,
    best: passes[0] ?? null,
    usesPass: transactions.some(isPass) || freeRides >= 5,
  }
}

export function monthsOf(history: CardHistory): string[] {
  const months = []
  for (let m = history.end.slice(0, 7); m >= history.start.slice(0, 7); m = addMonths(m, -1)) months.push(m)
  return months
}
