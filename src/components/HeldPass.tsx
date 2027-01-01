import { useState } from 'react'
import type { Fixes, MonthReport, Settings } from '../lib/analyze'
import { lineOf, type FareSource, type Ride } from '../lib/estimate'
import { monthLabel } from '../lib/dates'
import { busFare, PASSES, TRANSFER_DISCOUNT, TRANSFER_SOURCE } from '../lib/rules'
import { MODES } from '../lib/types'
import { isRoad, RideList, SOURCES } from './RideList'
import { Select } from './Select'
import { Heading, Money, Reveal, Segmented } from './ui'

const yuan = (n: number) => `$${n.toLocaleString('en-US')}`

/** Rides with the same line, start and fare source, most expensive first. */
function groupsOf(rides: Ride[]) {
  const groups = new Map<string, { ride: Ride; count: number; total: number }>()
  for (const ride of rides) {
    const key = [lineOf(ride.t), ride.from, ride.fare, ride.source].join('|')
    const g = groups.get(key) ?? { ride, count: 0, total: 0 }
    g.count += 1
    g.total += ride.fare - ride.discount
    groups.set(key, g)
  }
  return [...groups].map(([key, g]) => ({ key, ...g })).sort((a, b) => b.total - a.total)
}

/** What the 0 yuan rides of a pass would have cost, with the guesses open to correction. */
export function HeldPassValue({ report, settings, update, setFixes }: { report: MonthReport; settings: Settings; update: (s: Partial<Settings>) => void; setFixes: (change: (all: Fixes) => Fixes) => void }) {
  const [view, setView] = useState<'rides' | 'lines'>('rides')
  const held = report.held
  if (!held) return null
  const bus = busFare(settings.city, settings.resident)
  const step = bus.price || 15
  const fares = bus.by === 'section'
    ? ['一段', '兩段', '三段'].map((name, i) => ({ value: String(step * (i + 1)), label: `${name}票 ${yuan(step * (i + 1))}` }))
    : [...new Set([0, step, 25, 30, 40, 50, 60])].map((n) => ({ value: String(n), label: yuan(n) }))
  const discounts = held.rides.reduce((sum, r) => sum + r.discount, 0)
  const passes = PASSES.filter((p) => p.cities.includes(settings.city))
  return (
    <section id="held" aria-labelledby="held-title" className="mx-auto max-w-6xl px-5 py-14">
      <Heading id="held" title="月票幫你付了多少">月票搭乘的紀錄都是 0 元，這裡估算 {monthLabel(report.month)}每一趟原本的票價。</Heading>
      <Reveal className="panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-bold">你用的月票</span>
          <Select label="你用的月票" value={held.pass?.id ?? ''} groups={[{ options: passes.map((p) => ({ value: p.id, label: p.name })) }]} className="field !w-60 !py-2" onChange={(pass) => update({ pass })} />
        </div>
        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          {([
            ['月票搭乘原價', held.rides.reduce((sum, r) => sum + r.fare - r.discount, 0), discounts ? `已扣轉乘優惠 ${yuan(discounts)}` : `${held.rides.length} 趟`],
            ['沒買月票的花費', held.without.net, '含另外付費的搭乘，已扣回饋'],
            ['月票花費', held.cost, held.days < 30 ? `按使用 ${held.days} 天攤提` : '30 天'],
          ] as const).map(([label, value, note]) => (
            <div key={label} className="border-l-4 border-blue/40 pl-4">
              <dt className="font-bold">{label}</dt>
              <dd><Money value={value} className="text-4xl font-bold" /><span className="block text-sm text-soft">{note}</span></dd>
            </div>
          ))}
        </dl>
        <div className="my-6 max-w-xs"><Segmented label="列出方式" value={view} onChange={setView} options={[{ value: 'rides', label: '逐筆' }, { value: 'lines', label: '按路線' }]} /></div>
        {view === 'rides' ? <RideList rides={held.all} bus={bus} setFixes={setFixes} /> : <ul>
          {groupsOf(held.rides).map(({ key, ride, count, total }) => {
            const line = lineOf(ride.t)
            const road = isRoad(ride)
            const { [line]: chosen, ...rest } = settings.fares ?? {}
            const options = [{ value: 'auto', label: '自動估算' }, ...fares, ...(chosen !== undefined && !fares.some((f) => f.value === String(chosen)) ? [{ value: String(chosen), label: yuan(chosen) }] : [])]
            const place = ride.t.location || ride.t.provider
            return (
              <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule py-3 last:border-0">
                <span className="min-w-0 flex-1 basis-48"><b className="block truncate">{ride.from ? `${ride.from} → ${place}` : place}</b><span className="block text-sm text-soft">{MODES[ride.mode].label}　{yuan(ride.fare)} × {count} 趟　{SOURCES[ride.source as FareSource]}</span></span>
                {road && <Select label={`${place}的單程票價`} value={chosen === undefined ? 'auto' : String(chosen)} groups={[{ options }]} className="field !w-40 shrink-0 !py-2" onChange={(v) => update({ fares: v === 'auto' ? rest : { ...rest, [line]: Number(v) } })} />}
                <span className="num ml-auto w-16 text-right text-lg font-bold">{yuan(total)}</span>
              </li>
            )
          })}
        </ul>}
        <p className="mt-5 text-sm text-soft">
          這些是估算，不是實際扣款。紀錄只有出站站名，起站是用同系統的前一次出站推測。公車看不出搭了幾段，所以先看你以前在同路線付過多少，沒有就算一段；不對的話可以勾選幾趟一起改，或按路線改。逐筆的調整在查詢別張卡或關閉 App 後會清除。忘記刷上車或下車也算一趟。捷運與雙北公車 60 分鐘內轉乘，第二段<a className="link" href={TRANSFER_SOURCE} target="_blank" rel="noreferrer">折 {TRANSFER_DISCOUNT} 元</a>；其他縣市的轉乘優惠沒有計入。一律以全票計算，票價表來自交通部 TDX。
          {bus.confidence === 'check' && ` ${settings.city}的公車票價不是查自官方公告，請自行確認。`}
          {settings.city === '台中市' && settings.resident && ' 台中市民公車 10 公里內免費，所以預設 0 元。'}
        </p>
      </Reveal>
    </section>
  )
}
