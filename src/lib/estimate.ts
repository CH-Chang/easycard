/** Works out what the 0 yuan rides of a monthly pass would have cost. */
import { lowestFare, stationFare } from './fares'
import { busFare, TRANSFER_DISCOUNT } from './rules'
import type { Mode, Transaction } from './types'

/**
 * Where a fare comes from, best first: set on the ride or its line by the user, the full-fare counter
 * on the card, the operator's fare table, rides paid earlier, or the lowest fare.
 */
export type FareSource = 'fixed' | 'chosen' | 'counter' | 'table' | 'history' | 'base'

export interface Ride {
  /** The tap that carries the fare. */
  t: Transaction
  mode: Mode
  free: boolean
  /** Time of the last tap: when the ride ended, if the bus was tapped out of. */
  end: string
  /** Fare before the transfer discount. */
  fare: number
  /** First charge of the ride, the one a transfer discount comes off. */
  boarding: number
  discount: number
  source: FareSource | 'paid'
  /** The ride before a transfer. The discount is always on the second leg. */
  after?: Ride
  /** Station the ride is taken to have started from. */
  from?: string
}

/** What the user corrected on one ride. */
export interface RideFix { fare?: number; transfer?: boolean }

export interface FareSettings { city: string; resident: boolean; fares?: Record<string, number>; fixes?: Record<string, RideFix> }

export const lineOf = (t: Pick<Transaction, 'provider' | 'location'>) => `${t.provider}|${t.location}`

const ROAD: Mode[] = ['bus', 'intercity']
/** Longest time between getting on and off. */
const RIDE_MINUTES = { bus: 120, intercity: 300 }
/** The same for two charges, when they could also be two rides. */
const UNSURE_SECTION_MINUTES = 60
const TRANSFER_MINUTES = 60
/** Metro rows show when you left the gates, while a transfer counts from entry. */
const METRO_RIDE_MINUTES = 30
/** More than any metro trip costs. */
const COUNTER_LIMIT = 200

const minutes = (from: string, to: string) => (Date.parse(to.replace(' ', 'T')) - Date.parse(from.replace(' ', 'T'))) / 60_000

type Row = { t: Transaction; mode: Mode }

/**
 * Oldest first, with the two taps of a bus ride joined. Either tap can be missing,
 * because people forget; a tap without a partner is a ride of its own.
 *
 * Two charges in a row are the two sections of one ride, taken on getting on and
 * off. They are two rides when the second has its own 0 yuan tap off, which means
 * the tap off of the first was forgotten.
 */
function ridesOf(rows: Row[]): Ride[] {
  const near = (a: Row, b: Row | undefined, limit = RIDE_MINUTES[a.mode as 'bus' | 'intercity']) => b !== undefined && minutes(a.t.time, b.t.time) <= limit
  const next = new Map<Row, Row>()
  const latest = new Map<string, Row>()
  for (const row of rows.filter((r) => ROAD.includes(r.mode))) {
    const before = latest.get(lineOf(row.t))
    if (before) next.set(before, row)
    latest.set(lineOf(row.t), row)
  }
  const isFree = (row: Row | undefined) => row?.t.amount === 0
  // Only a history that lists 0 yuan taps off can tell two sections from a quick return trip.
  const listsTapOff = [...next].some(([on, off]) => on.t.amount > 0 && isFree(off) && near(on, off))
  const sectionLimit = listsTapOff ? RIDE_MINUTES.bus : UNSURE_SECTION_MINUTES

  const rides: Ride[] = []
  const open = new Map<string, { row: Row; ride: Ride }>()
  for (const row of rows) {
    const { t, mode } = row
    const key = lineOf(t)
    const on = open.get(key)
    if (on && near(on.row, row)) {
      const bothPaid = t.amount > 0 && !on.ride.free
      const after = next.get(row)
      const sections = bothPaid && mode === 'bus' && near(on.row, row, sectionLimit) && !(isFree(after) && near(row, after))
      if (!bothPaid || sections) {
        on.ride.end = t.time
        if (sections) on.ride.fare += t.amount
        else if (t.amount > 0) Object.assign(on.ride, { t, free: false, fare: t.amount, boarding: t.amount })
        open.delete(key)
        continue
      }
    }
    const ride: Ride = { t, mode, free: t.amount === 0, end: t.time, fare: t.amount, boarding: t.amount, discount: 0, source: 'paid' }
    rides.push(ride)
    if (ROAD.includes(mode)) open.set(key, { row, ride })
  }
  return rides
}

function discountAfter(previous: Ride | undefined, ride: Ride): number {
  if (!previous) return 0
  const kinds = [previous.mode, ride.mode].sort().join()
  if (!['bus,metro', 'bus,ntmetro', 'metro,ntmetro'].includes(kinds)) return 0
  const limit = TRANSFER_MINUTES + (ride.mode === 'bus' ? 0 : METRO_RIDE_MINUTES)
  return minutes(previous.end, ride.t.time) <= limit ? TRANSFER_DISCOUNT : 0
}

const lowest = (mode: Mode, { city, resident }: FareSettings) => (ROAD.includes(mode) ? busFare(city, resident).price : (lowestFare(mode) ?? 0))

function mostCommon(values: number[] = []): number | null {
  const count = new Map<number, number>()
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? null
}

/**
 * Every ride of the history, with a fare for the free ones. Metro and TRA rows
 * name only the station you left from, so a trip is taken to start where the one
 * before it on the same system ended.
 */
export function estimateRides(rows: { t: Transaction; mode: Mode }[], settings: FareSettings): Ride[] {
  // The site lists the newest first; reversing keeps taps of the same second in order.
  const sorted = rows.filter(({ mode }) => mode !== 'other' && mode !== 'bike').reverse().sort((a, b) => a.t.time.localeCompare(b.t.time))
  const rides = ridesOf(sorted)
  const paid = new Map<string, number[]>()
  rides.forEach((ride, i) => {
    ride.discount = discountAfter(rides[i - 1], ride)
    if (ride.discount) ride.after = rides[i - 1]
    if (ride.free) return
    const key = lineOf(ride.t)
    // Less than the lowest fare means the discount was given.
    const discounted = ride.boarding < lowest(ride.mode, settings)
    paid.set(key, [...(paid.get(key) ?? []), ride.fare + (discounted ? ride.discount : 0)])
    // What was really paid already has the discount in it.
    ride.discount = 0
  })

  const last = new Map<Mode, Transaction>()
  for (const ride of rides) {
    const { t, mode } = ride
    const before = last.get(mode)
    last.set(mode, t)
    if (!ride.free) continue
    const fix = settings.fixes?.[t.id]
    if (fix?.transfer !== undefined) ride.discount = fix.transfer ? TRANSFER_DISCOUNT : 0
    const set = (fare: number | null | undefined, source: FareSource) => {
      if (fare == null) return false
      Object.assign(ride, { fare, source, discount: Math.min(fare, ride.discount) })
      return true
    }
    const table = before && !ROAD.includes(mode) ? stationFare(mode, before.location, t.location) : null
    if (table) ride.from = before!.location
    if (set(fix?.fare, 'fixed') || set(settings.fares?.[lineOf(t)], 'chosen')) continue
    if (!ROAD.includes(mode)) {
      const follows = t.tripCount === 1 ? 0 : before && t.tripCount > 1 && t.tripCount === before.tripCount + 1 ? before.tripAmount : null
      const counted = follows === null ? 0 : t.tripAmount - follows
      if (counted > 0 && counted <= COUNTER_LIMIT && set(counted, 'counter')) continue
      if (set(table, 'table')) continue
    }
    if (set(mostCommon(paid.get(lineOf(t))), 'history')) continue
    set(lowest(mode, settings), 'base')
  }
  return rides
}
