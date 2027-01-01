import data from './fares.json'
import type { Mode } from './types'

interface Network { stations: string[]; fares: string }
type System = keyof typeof data

/** Fare tables that share stations or gates, by mode. */
const SYSTEMS: Partial<Record<Mode, System[]>> = {
  metro: ['TRTC', 'NTMC', 'NTDLRT', 'NTALRT'],
  ntmetro: ['NTDLRT', 'NTALRT', 'NTMC', 'TRTC'],
  tymetro: ['TYMC'],
  tcmetro: ['TMRT'],
  khmetro: ['KRTC', 'KLRT'],
  tra: ['TRA'],
}

const COMPANY = /(台北|新北|桃園|台中|高雄)?(大眾)?捷運(股份有限)?(公司)?|(高雄|淡海|安坑)輕軌|台灣鐵路|台鐵(?!美術館)|北捷|桃捷|中捷|高捷/g

/** `捷運台北車站(BL12)` and `臺北車站` both become `台北`. */
export const stationName = (text: string) =>
  text
    .replaceAll('臺', '台')
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(COMPANY, '')
    .replace(/^[A-Z]{1,2}\d{1,2}[A-Z]?/, '')
    .replace(/[\s\-_－]/g, '')
    .replace(/(車站|站)$/, '')

const names = Object.fromEntries(Object.entries(data).map(([k, n]) => [k, n.stations.map(stationName)])) as Record<System, string[]>

function find(system: System, location: string): number {
  const name = stationName(location)
  if (name.length < 2) return -1
  const exact = names[system].indexOf(name)
  if (exact >= 0) return exact
  // `台北101` for `台北101/世貿`, as long as only one station fits.
  const around = names[system].flatMap((n, i) => (n.includes(name) ? [i] : []))
  if (around.length === 1) return around[0]
  // Extra words around a name. It must be most of the text, or any `台北…` would be Taipei Main Station.
  const inside = names[system].map((n, i) => ({ n, i })).filter(({ n }) => n.length * 2 > name.length && name.includes(n))
  return inside.length ? inside.reduce((a, b) => (b.n.length > a.n.length ? b : a)).i : -1
}

function between({ fares }: Network, a: number, b: number): number {
  const [high, low] = a > b ? [a, b] : [b, a]
  const at = high * (high + 1) + low * 2
  return parseInt(fares.slice(at, at + 2), 36)
}

/** Shared by the heavy lines and the Circular and Sanying lines. */
const INTERCHANGES = ['大坪林', '景安', '板橋', '頭前庄', '頂埔']
/** The flat part of a fare, which one ride through an interchange pays once. */
const FLAG_FALL = 20

/** Adult fare of a trip, or null when the stations are unknown or not joined. */
export function stationFare(mode: Mode, from: string, to: string): number | null {
  const systems = SYSTEMS[mode] ?? []
  for (const s of systems) {
    const [a, b] = [find(s, from), find(s, to)]
    if (a >= 0 && b >= 0 && a !== b) return between(data[s], a, b) || null
  }
  if (mode !== 'metro' && mode !== 'ntmetro') return null
  // TDX has no table across the two operators, so join their fares at an interchange.
  let best = Infinity
  for (const [x, y] of [[from, to], [to, from]])
    for (const via of INTERCHANGES) {
      const [a, m, n, b] = [find('TRTC', x), find('TRTC', via), find('NTMC', via), find('NTMC', y)]
      if (Math.min(a, m, n, b) < 0) continue
      const first = a === m ? FLAG_FALL : between(data.TRTC, a, m)
      const second = b === n ? FLAG_FALL : between(data.NTMC, n, b)
      if (first && second) best = Math.min(best, first + second - FLAG_FALL)
    }
  return best < Infinity ? best : null
}

/** Cheapest ride of a mode, for when nothing else is known. */
export function lowestFare(mode: Mode): number | null {
  const system = SYSTEMS[mode]?.[0]
  if (!system) return null
  return Math.min(...data[system].fares.match(/../g)!.map((f) => parseInt(f, 36)).filter(Boolean))
}
