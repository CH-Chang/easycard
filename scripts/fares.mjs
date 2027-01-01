/**
 * Writes src/lib/fares.json: adult e-ticket fares between every two stations.
 * Source: TDX (https://tdx.transportdata.tw), open data of the operators.
 * Anonymous use of TDX is limited to a few requests a day. Pass a folder of
 * saved `<system>.json` responses to read those instead: `node scripts/fares.mjs <folder>`.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const API = 'https://tdx.transportdata.tw/api/basic'
const METROS = ['TRTC', 'NTMC', 'NTDLRT', 'NTALRT', 'TYMC', 'TMRT', 'KRTC', 'KLRT']
/** TDX train type of local trains, the ones a monthly pass covers. */
const LOCAL = 6
const folder = process.argv[2]

async function load(system, path) {
  let bytes
  if (folder) bytes = readFileSync(`${folder}/${system}.json`)
  else {
    const response = await fetch(`${API}/${path}?%24format=JSON`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    if (!response.ok) throw new Error(`${system}: HTTP ${response.status}`)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  while (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes)
  return records(bytes)
}

/** The full TRA list is too long for one string, so parse it record by record. */
function* records(bytes) {
  const mark = '{"OriginStationID"'
  for (let at = bytes.indexOf(mark), next; at >= 0; at = next) {
    next = bytes.indexOf(mark, at + 1)
    const text = bytes.toString('utf8', at, next < 0 ? bytes.length : next)
    yield JSON.parse(text.slice(0, text.lastIndexOf(next < 0 ? ']' : ',')))
  }
}

function* localTrains(rows) {
  for (const row of rows) if (row.TrainType === LOCAL) yield row
}

/** Lower triangle of the fare matrix, two base 36 digits a pair, `00` when unknown. */
function pack(system, rows) {
  const stations = []
  const fares = new Map()
  const index = (name) => {
    const at = stations.indexOf(name)
    return at < 0 ? stations.push(name) - 1 : at
  }
  for (const row of rows) {
    const from = index(row.OriginStationName.Zh_tw)
    const to = index(row.DestinationStationName.Zh_tw)
    const price = row.Fares.find((f) => f.TicketType === 1 && f.FareClass === 1)?.Price
    if (!(price > 0)) continue
    const key = `${Math.max(from, to)},${Math.min(from, to)}`
    fares.set(key, Math.min(price, fares.get(key) ?? Infinity))
  }
  let text = ''
  for (let a = 0; a < stations.length; a++)
    for (let b = 0; b <= a; b++) {
      const price = fares.get(`${a},${b}`) ?? 0
      // Fares too long for two digits cross half the island: no pass covers those.
      text += (price < 36 * 36 ? price : 0).toString(36).padStart(2, '0')
    }
  console.log(`${system}: ${stations.length} stations, ${fares.size} fares`)
  return { stations, fares: text }
}

const out = {}
for (const system of METROS) out[system] = pack(system, await load(system, `v2/Rail/Metro/ODFare/${system}`))
out.TRA = pack('TRA', localTrains(await load('TRA', 'v3/Rail/TRA/ODFare')))
writeFileSync('src/lib/fares.json', `${JSON.stringify(out)}\n`)
