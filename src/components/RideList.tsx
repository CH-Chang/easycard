import { ArrowLeftRight, Check } from 'lucide-react'
import { useState } from 'react'
import type { Fixes } from '../lib/analyze'
import type { FareSource, Ride, RideFix } from '../lib/estimate'
import { TRANSFER_DISCOUNT, type BusFare } from '../lib/rules'
import { MODES } from '../lib/types'
import { Sheet } from './Sheet'
import { Button, dollars, Segmented } from './ui'

export const SOURCES: Record<FareSource, string> = {
  fixed: '你調整的票價',
  chosen: '你選的票價',
  counter: '卡片累計金額',
  table: '官方票價表',
  history: '你以前付過的票價',
  base: '基本票價，可能偏低',
}

export const isRoad = (ride: Ride) => ride.mode === 'bus' || ride.mode === 'intercity'
const placeOf = (ride: Ride) => ride.t.location || ride.t.provider

type Filter = 'all' | 'road' | 'rail' | 'transfer'
const FILTERS: { value: Filter; label: string; test: (r: Ride) => boolean }[] = [
  { value: 'all', label: '全部', test: () => true },
  { value: 'road', label: '公車', test: isRoad },
  { value: 'rail', label: '捷運台鐵', test: (r) => !isRoad(r) },
  { value: 'transfer', label: '有轉乘', test: (r) => r.discount > 0 },
]
const PAGE = 30

/** Every ride of the month, to pick some and correct them together. */
export function RideList({ rides, bus, setFixes }: { rides: Ride[]; bus: BusFare; setFixes: (change: (all: Fixes) => Fixes) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [limit, setLimit] = useState(PAGE)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState(false)
  const [custom, setCustom] = useState('')

  const shown = rides.filter(FILTERS.find((f) => f.value === filter)!.test)
  const open = shown.filter((r) => r.free)
  const chosen = rides.filter((r) => r.free && picked.has(r.t.id))
  const all = open.length > 0 && open.every((r) => picked.has(r.t.id))
  const toggle = (ids: string[], on: boolean) =>
    setPicked((old) => {
      const next = new Set(old)
      for (const id of ids) on ? next.add(id) : next.delete(id)
      return next
    })
  const fix = (change: RideFix | null) =>
    setFixes((old) => {
      const next = { ...old }
      for (const { t } of chosen) {
        if (change) next[t.id] = { ...next[t.id], ...change }
        else delete next[t.id]
      }
      return next
    })
  const close = () => {
    setEditing(false)
    setCustom('')
  }
  const sections = bus.by === 'section' && chosen.every(isRoad)
  const option = 'min-h-12 rounded-2xl px-2 font-bold transition-colors'
  const look = (on: boolean) => `${option} ${on ? 'bg-blue text-white' : 'bg-sky hover:text-blue'}`
  const same = (test: (r: Ride) => boolean) => chosen.length > 0 && chosen.every(test)
  const price = Number(custom)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="max-w-full overflow-x-auto"><Segmented label="搭乘類型" value={filter} onChange={(f) => { setFilter(f); setLimit(PAGE) }} options={FILTERS} /></div>
        <button type="button" disabled={!open.length} onClick={() => toggle(open.map((r) => r.t.id), !all)} className="link min-h-11 disabled:opacity-50">{all ? '取消全選' : `全選 ${open.length} 趟`}</button>
      </div>
      <ul className="mt-3">
        {shown.slice(0, limit).map((ride) => {
          const { t, free, after, discount, fare } = ride
          const on = picked.has(t.id)
          return (
            <li key={t.id} className="border-b border-rule last:border-0">
              <button type="button" role="checkbox" aria-checked={on} disabled={!free} onClick={() => toggle([t.id], !on)} className={`flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left transition-colors ${on ? 'bg-sky' : ''} disabled:cursor-default`}>
                <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 ${on ? 'border-blue bg-blue text-white' : 'border-[#8496aa]'} ${free ? '' : 'opacity-0'}`}>{on && <Check size={16} />}</span>
                <span className="num w-11 shrink-0 text-sm text-soft">{t.time.slice(5, 10).replace('-', '/')}<br />{t.time.slice(11, 16)}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{ride.from ? `${ride.from} → ${placeOf(ride)}` : placeOf(ride)}</b>
                  <span className="block text-sm text-soft">{MODES[ride.mode].label}　{free ? SOURCES[ride.source as FareSource] : '實際扣款'}</span>
                  {discount > 0 && (
                    <span className="mt-1 flex items-center gap-1 text-sm font-bold text-[#0a6b4e]"><ArrowLeftRight aria-hidden size={14} className="shrink-0" />{after ? `從${MODES[after.mode].label}「${placeOf(after)}」轉乘` : '轉乘'}</span>
                  )}
                </span>
                <span className="num shrink-0 text-right">
                  <b className="block text-lg">{dollars(fare - discount)}</b>
                  {discount > 0 && <span className="block text-sm text-soft">{fare} − {discount}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {!shown.length && <p className="py-8 text-center text-soft">沒有符合的搭乘。</p>}
      {shown.length > limit && <Button tone="plain" className="mt-4 w-full" onClick={() => setLimit(limit + PAGE)}>再看 {Math.min(PAGE, shown.length - limit)} 趟</Button>}
      {chosen.length > 0 && (
        <div className="sticky bottom-[calc(var(--tab-bar)+var(--inset-bottom)+0.5rem)] z-10 mt-4 flex items-center justify-between gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-white shadow-high">
          <span className="font-bold" aria-live="polite">已選 {chosen.length} 趟</span>
          <span className="flex items-center gap-1">
            <button type="button" className="min-h-11 px-3 font-bold" onClick={() => setPicked(new Set())}>取消</button>
            <Button tone="lamp" onClick={() => setEditing(true)}>一起調整</Button>
          </span>
        </div>
      )}
      <Sheet open={editing} title={`調整 ${chosen.length} 趟`} onClose={close}>
        <h3 className="font-bold">票價（還沒扣轉乘）</h3>
        {sections && (
          <div className="mt-2 grid grid-cols-3 gap-2">
            {['一段', '兩段', '三段'].map((name, i) => {
              const fare = bus.price * (i + 1)
              return <button key={name} type="button" aria-pressed={same((r) => r.fare === fare)} className={look(same((r) => r.fare === fare))} onClick={() => fix({ fare })}>{name} {dollars(fare)}</button>
            })}
          </div>
        )}
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (custom) { fix({ fare: price }); setCustom('') } }}>
          <input className="field num" inputMode="numeric" aria-label="自己輸入票價" placeholder="自己輸入，0 代表不計入" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 4))} />
          <Button type="submit" tone="plain" disabled={!custom}>套用</Button>
        </form>
        <h3 className="mt-5 font-bold">轉乘優惠</h3>
        <p className="text-sm text-soft">折在轉乘的第二段。捷運轉公車折公車，公車轉捷運折捷運。</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={same((r) => r.discount > 0)} className={look(same((r) => r.discount > 0))} onClick={() => fix({ transfer: true })}>有，折 {TRANSFER_DISCOUNT} 元</button>
          <button type="button" aria-pressed={same((r) => r.discount === 0)} className={look(same((r) => r.discount === 0))} onClick={() => fix({ transfer: false })}>沒有</button>
        </div>
        <div className="mt-6 flex justify-between gap-3">
          <Button tone="plain" onClick={() => fix(null)}>還原成自動</Button>
          <Button onClick={() => { close(); setPicked(new Set()) }}>完成</Button>
        </div>
      </Sheet>
    </div>
  )
}
