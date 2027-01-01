import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, ExternalLink, MapPin, Search, TrainFront } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { MonthReport, Rebate, Settings } from '../lib/analyze'
import { isTopUp, modeOf } from '../lib/analyze'
import { monthLabel } from '../lib/dates'
import { PASS_SOURCE, REGIONS } from '../lib/rules'
import { MODES, type Mode } from '../lib/types'
import { Select } from './Select'
import { Button, Heading, Money, Reveal, Segmented, Switch } from './ui'

const CITY_GROUPS = REGIONS.map((r) => ({ name: r.name, options: r.cities.map((c) => ({ value: c as string, label: c as string })) }))
const MODE_GROUPS: { options: { value: Mode | 'auto'; label: string }[] }[] = [
  { options: [{ value: 'auto', label: '自動判斷' }, ...(Object.keys(MODES) as Mode[]).map((m) => ({ value: m, label: MODES[m].label }))] },
]
const SHELL = 'mx-auto max-w-6xl px-5 py-14'
const yuan = (n: number) => `$${n.toLocaleString('en-US')}`

function verdictOf(r: MonthReport): { title: string; body: ReactNode; good: boolean } {
  if (r.held) {
    const { pass, saving, cost, without, rides } = r.held
    const good = saving >= 0
    return {
      title: good ? `月票划算，大約省了 ${yuan(saving)}` : `月票還沒回本，大約多花 ${yuan(-saving)}`,
      body: `「${pass?.name ?? '月票'}」搭了 ${rides.length} 趟。沒買的話大約要花 ${yuan(without.net)}，現在是月票 ${yuan(cost)}${r.net ? `加另外付的 ${yuan(r.net)}` : ''}。票價是估算的，可以在下面修正。`,
      good,
    }
  }
  if (!r.rides) return { title: '這個月沒有付費搭乘', body: '換一個月份看看，或確認查詢期間有涵蓋到。', good: true }
  if (r.best && r.best.saving > 0)
    return { title: `不太划算，改買月票可省 ${yuan(r.best.saving)}`, body: `「${r.best.pass.name}」${yuan(r.best.price)}，可以取代你 ${yuan(r.best.covered)} 的車資。`, good: false }
  if (r.missedTotal > 0)
    return { title: `可以更划算，少拿了 ${yuan(r.missedTotal)}`, body: 'TPASS 常客優惠要先登錄才有回饋。已經登錄的話，請打開上面的開關。', good: false }
  if (r.best)
    return { title: '划算，照現在這樣搭就好', body: `換成最接近的「${r.best.pass.name}」，反而要多花 ${yuan(-r.best.saving)}。`, good: true }
  return { title: `拿回 ${yuan(r.rebateTotal)}`, body: '你選的縣市沒有收錄月票方案。', good: true }
}

function DailyChart({ report, estimated }: { report: MonthReport; estimated: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(100, Math.ceil(Math.max(...report.daily.map((d) => d.amount)) / 50) * 50)
  const day = hover === null ? null : report.daily[hover]
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-bold">{estimated ? '每天的車資（估算原價）' : '每天的車資'}</h3>
        <p className="num min-h-6 text-soft" aria-live="polite">
          {day ? `${Number(day.date.slice(5, 7))}/${Number(day.date.slice(8))}　${yuan(day.amount)}　${day.rides} 趟` : '點長條看當天金額'}
        </p>
      </div>
      <div className="relative mt-4 h-44" onPointerLeave={() => setHover(null)}>
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="absolute inset-x-0 border-t border-rule" style={{ top: `${(1 - f) * 100}%` }}>
            <span className="num absolute -top-5 left-0 text-xs text-soft">{f ? yuan(max * f) : ''}</span>
          </div>
        ))}
        <div className="absolute inset-y-0 right-0 left-10 flex">
          {report.daily.map((d, i) => (
            <button
              key={d.date}
              type="button"
              tabIndex={d.amount ? 0 : -1}
              aria-label={`${d.date} ${d.amount} 元 ${d.rides} 趟`}
              onPointerEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => setHover(i)}
              className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
            >
              <motion.span
                className="block w-full max-w-4 origin-bottom rounded-t bg-blue transition-opacity"
                style={{ height: `${(d.amount / max) * 100}%`, opacity: hover === null || hover === i ? 1 : 0.35 }}
                initial={{ scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true }}
                animate={{ scaleX: hover === i ? 1.25 : 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 18, delay: hover === null ? i * 0.018 : 0 }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="num mt-1.5 flex justify-between pl-10 text-xs text-soft"><span>1 日</span><span>15 日</span><span>{report.daily.length} 日</span></div>
    </div>
  )
}

export function Verdict({ report, months, month, setMonth, settings, update, demo }: { report: MonthReport; months: string[]; month: string; setMonth: (m: string) => void; settings: Settings; update: (s: Partial<Settings>) => void; demo: boolean }) {
  const verdict = verdictOf(report)
  // On a pass, the charts show what the rides were worth.
  const shown = report.held?.without ?? report
  const resident = report.passes.find((p) => p.pass.resident)?.pass.resident
  const top = Math.max(1, ...shown.byMode.map((m) => m.spend))
  return (
    <section id="verdict" aria-labelledby="verdict-title" className={SHELL}>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-lift" role="group" aria-label="月份">
          {months.map((m) => (
            <motion.button key={m} type="button" aria-pressed={m === month} onClick={() => setMonth(m)} whileHover={{ y: -2 }} whileTap={{ scale: 0.9 }} className={`relative min-h-11 rounded-full px-4 font-bold whitespace-nowrap transition-colors ${m === month ? 'text-white' : 'text-soft hover:text-blue'}`}>
              {m === month && <motion.span layoutId="month" className="absolute inset-0 rounded-full bg-blue" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
              <span className="num relative">{monthLabel(m)}</span>
            </motion.button>
          ))}
        </div>
        <Select label="你主要在哪裡搭車？" value={settings.city} groups={CITY_GROUPS} onChange={(city) => update({ city })} className="min-h-13 rounded-full bg-white pr-4 pl-5 shadow-lift transition-shadow hover:shadow-high">
          <MapPin aria-hidden size={18} className="text-red transition-transform duration-300 group-hover:-translate-y-1" />
          <span><span className="text-soft">我主要在</span> <span className="text-blue">{settings.city}</span> <span className="text-soft">搭車</span></span>
        </Select>
        {demo && <span className="rounded-full bg-lamp px-4 py-2 text-sm font-bold">示範資料，不是真的紀錄</span>}
        {!report.complete && <span className="rounded-full bg-white px-4 py-2 text-sm font-bold text-soft">這個月的紀錄還不完整，金額是目前累計</span>}
      </div>
      <div className="panel mb-6 flex flex-wrap items-center gap-x-8 gap-y-2 px-5 py-4">
        <Switch checked={settings.tpass} onChange={(tpass) => update({ tpass })}>已登錄 TPASS 常客優惠</Switch>
        {resident && <Switch checked={settings.resident} onChange={(v) => update({ resident: v })}>我是{resident.city}</Switch>}
        {!settings.tpass && (
          <p className="text-sm text-soft">登錄才有 TPASS 回饋。免費，但不能回溯，隔天才開始累計。<a className="link" href="https://tpass.thb.gov.tw/" target="_blank" rel="noreferrer">前往登錄</a></p>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={month} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.25 }}>
          <motion.div layout className={`relative overflow-hidden rounded-[2rem] p-6 text-white shadow-high sm:p-10 ${verdict.good ? 'bg-[#0a6b4e]' : 'bg-[#b52f26]'}`}>
            <span aria-hidden className="track-flow absolute inset-x-0 bottom-0 h-2.5 bg-lamp" />
            <h2 id="verdict-title" className="text-3xl leading-tight font-black sm:text-5xl">{verdict.title}</h2>
            <p className="mt-3 max-w-2xl text-lg">{verdict.body}</p>
            <dl className="mt-8 grid gap-x-8 gap-y-5 pb-3 sm:grid-cols-3">
              {(report.held
                ? ([['沒買月票約花', report.held.without.net], ['月票', report.held.cost], ['另外付費', report.net]] as const)
                : ([['付出車資', report.transit], ['拿回回饋', report.rebateTotal], ['實際花費', report.net]] as const)
              ).map(([label, value]) => (
                <div key={label} className="border-l-4 border-white/50 pl-4">
                  <dt className="font-bold">{label}</dt>
                  <dd><Money value={value} className="text-5xl font-bold" /></dd>
                </div>
              ))}
            </dl>
          </motion.div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <Reveal className="panel p-6"><DailyChart report={shown} estimated={Boolean(report.held)} /></Reveal>
            <Reveal className="panel p-6" delay={0.08}>
              <h3 className="text-lg font-bold">{report.held ? '車資落在哪裡（估算原價）' : '錢花在哪裡'}</h3>
              <ul className="mt-4 grid gap-4">
                {shown.byMode.map((m, i) => (
                  <li key={m.mode} className="group">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-bold">{MODES[m.mode].label} <span className="num text-sm font-medium text-soft">{m.rides} {m.mode === 'other' ? '筆' : '趟'}</span></span>
                      <span className="num font-bold">{yuan(m.spend)}</span>
                    </div>
                    <div className="mt-1.5 h-2.5">
                      <motion.div className={`h-full rounded-r transition-[filter] group-hover:brightness-125 ${m.mode === 'other' ? 'bg-[#8496aa]' : 'bg-blue'}`} initial={{ width: 0 }} whileInView={{ width: `${(m.spend / top) * 100}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 70, damping: 15, delay: i * 0.08 }} />
                    </div>
                  </li>
                ))}
                {!report.byMode.length && <li className="text-soft">沒有扣款紀錄。</li>}
              </ul>
              {report.byMode.some((m) => m.mode === 'other') && <p className="mt-4 text-sm text-soft">其他消費不算進車資。</p>}
            </Reveal>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  )
}

const LINE_COLORS: Partial<Record<Mode, string>> = { metro: '#0b6fc2', bus: '#0e9068', intercity: '#e0453a', tra: '#8a5ac8', ntmetro: '#d98a00', tcmetro: '#0e9068' }

/** Tiers drawn as stations; the train stands at the number of rides taken. */
function RebateLine({ rebate, index }: { rebate: Rebate; index: number }) {
  const { scheme, rides, base } = rebate
  const color = LINE_COLORS[scheme.mode] ?? '#0b6fc2'
  const tiers = scheme.tiers ?? []
  const count = tiers.length + 1
  // Stations are evenly spaced, so interpolate between the two around `rides`.
  const marks = [0, ...tiers.map((t) => t.rides)]
  const at = marks.findLastIndex((m) => rides >= m)
  const upper = marks[at + 1]
  const position = scheme.step
    ? (base % scheme.step.spend) / scheme.step.spend
    : (at + (upper ? (rides - marks[at]) / (upper - marks[at]) : Math.min(0.6, (rides - marks[at]) / marks[at]))) / count
  const labels = scheme.step ? [] : tiers
  return (
    <Reveal delay={index * 0.06}>
      <motion.article whileHover={{ y: -5 }} whileTap={{ scale: 0.99 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="panel group p-6 hover:shadow-high">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold">{scheme.name}</h3>
            <p className="mt-1 text-sm text-soft">
              {rides} 趟，車資 {yuan(base)}{rebate.percent > 0 && `，回饋 ${rebate.percent}%`}
            </p>
          </div>
          <div className="text-right">
            <Money value={rebate.amount} className={`text-4xl font-bold ${rebate.missed ? 'text-soft line-through' : ''}`} />
            {rebate.missed && rebate.amount > 0 && <p className="text-sm font-bold text-[#a3231a]">沒登錄，拿不到</p>}
          </div>
        </div>
        <div className="relative mx-3 mt-10 mb-12 h-2.5 rounded-full" style={{ background: `${color}2e` }}>
          <motion.div className="track-flow absolute inset-y-0 left-0 rounded-full" style={{ backgroundColor: color }} initial={{ width: 0 }} whileInView={{ width: `${position * 100}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 45, damping: 14, delay: 0.2 }} />
          {labels.map((t, i) => {
            const reached = rides >= t.rides
            return (
              <div key={t.rides} className="absolute top-1/2" style={{ left: `${((i + 1) / count) * 100}%` }}>
                <span className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 transition-transform duration-300 group-hover:scale-125" style={{ borderColor: color, background: reached ? color : '#fff' }} />
                <span className="num absolute top-4 -translate-x-1/2 text-center text-sm leading-tight whitespace-nowrap"><b>{t.percent}%</b><br /><span className="text-soft">{t.rides} 趟</span></span>
              </div>
            )
          })}
          <motion.div aria-hidden className="absolute top-1/2" initial={{ left: '0%' }} whileInView={{ left: `${position * 100}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 45, damping: 14, delay: 0.2 }}>
            <span className="absolute -top-10 -translate-x-1/2"><span className="engine grid h-8 w-8 place-items-center rounded-lg text-white shadow-lift" style={{ background: color }}><TrainFront size={19} /></span></span>
          </motion.div>
        </div>
        <p className="font-bold">
          {scheme.step
            ? `再搭 ${yuan(scheme.step.spend - (base % scheme.step.spend))}，多拿 ${yuan(scheme.step.reward)}`
            : rebate.next ? `再搭 ${rebate.next.rides} 趟，升到 ${rebate.next.percent}%` : '已經是最高級距'}
        </p>
        <p className="mt-1 text-sm text-soft">
          {scheme.note && `${scheme.note}。`}{scheme.claim}。<a className="link" href={scheme.source} target="_blank" rel="noreferrer">資料來源<ExternalLink className="ml-0.5 inline" size={13} /></a>
        </p>
        {scheme.confidence === 'check' && <p className="mt-3 rounded-xl bg-lamp/30 px-3 py-2 text-sm font-bold">這個規則不是查自最新官方公告，金額僅供參考。</p>}
      </motion.article>
    </Reveal>
  )
}

export function Rebates({ report }: { report: MonthReport }) {
  return (
    <section id="rebates" aria-labelledby="rebates-title" className={SHELL}>
      <Heading id="rebates" title="搭到第幾站，回饋就有多少">列車停在你 {monthLabel(report.month)}的搭乘次數，每一站是一個回饋級距。</Heading>
      {report.rebates.length ? (
        <div className="grid items-start gap-6 md:grid-cols-2">{report.rebates.map((r, i) => <RebateLine key={r.scheme.id} rebate={r} index={i} />)}</div>
      ) : (
        <p className="panel p-6 text-soft">這個月沒有可以累計回饋的付費搭乘。桃園、高雄捷運目前沒有收錄常客回饋。</p>
      )}
    </section>
  )
}

export function Passes({ report: actual, settings, update }: { report: MonthReport; settings: Settings; update: (s: Partial<Settings>) => void }) {
  const { held } = actual
  const report = held?.without ?? actual
  const max = Math.max(1, report.net, ...report.passes.map((p) => report.net + -p.saving))
  const rows = [
    { key: 'now', name: held ? '不買月票' : '照現在這樣搭', detail: held ? '估算車資扣掉回饋' : '車資扣掉回饋', total: report.net, now: true },
    ...report.passes.map((p) => ({
      key: p.pass.id,
      name: p.pass.name,
      detail: `月票 ${yuan(p.price)}${report.net - p.saving > p.price ? `，另付 ${yuan(report.net - p.saving - p.price)}` : ''}`,
      total: report.net - p.saving,
      now: false,
    })),
  ].sort((a, b) => a.total - b.total)
  return (
    <section id="passes" aria-labelledby="passes-title" className={SHELL}>
      <Heading id="passes" title={held ? '換別種月票呢' : '如果改買月票呢'}>用你 {monthLabel(report.month)}的搭乘紀錄，算出每種買法的整月花費。</Heading>
      <Reveal className="panel p-6">
        <h3 className="text-lg font-bold">你主要在哪裡搭車？</h3>
        <div className="mt-3 mb-6 grid gap-2">
          {REGIONS.map((region) => (
            <div key={region.name} role="group" aria-label={region.name} className="flex flex-wrap items-center gap-2">
              <span className="w-full text-sm font-bold text-soft sm:w-20">{region.name}</span>
              {region.cities.map((c) => (
                <motion.button key={c} type="button" aria-pressed={c === settings.city} onClick={() => update({ city: c })} whileHover={{ y: -3 }} whileTap={{ scale: 0.88 }} className={`relative min-h-11 rounded-full px-4 font-bold transition-colors ${c === settings.city ? 'text-white' : 'bg-sky hover:text-blue'}`}>
                  {c === settings.city && <motion.span layoutId="city" className="absolute inset-0 rounded-full bg-blue" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
                  <span className="relative">{c}</span>
                </motion.button>
              ))}
            </div>
          ))}
        </div>
        <ul className="grid gap-2">
          {rows.map((r, i) => (
            <motion.li layout key={r.key} transition={{ type: 'spring', stiffness: 260, damping: 28 }} className="group rounded-2xl p-3 transition-colors hover:bg-sky">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-bold">{r.name}{i === 0 && <span className="ml-2 inline-block rounded-full bg-lamp px-3 py-0.5 text-sm">最省</span>}</span>
                <span><span className="num mr-3 text-sm text-soft">{r.detail}</span><Money value={r.total} className="text-2xl font-bold" /></span>
              </div>
              <div className="mt-2 h-4">
                <motion.div className={`h-full min-w-1 rounded-r ${r.now ? 'bg-ink' : 'bg-blue'}`} initial={{ width: 0 }} whileInView={{ width: `${(r.total / max) * 100}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 80, damping: 17, delay: i * 0.07 }} />
              </div>
            </motion.li>
          ))}
        </ul>
        <p className="mt-5 text-sm text-soft">
          試算假設同類型的車都在月票範圍內，跨區搭乘請自行扣除。YouBike 不計入。價格是 2026 年 11 月的<a className="link" href={PASS_SOURCE} target="_blank" rel="noreferrer">媒體整理</a>，購買前請確認。
        </p>
      </Reveal>
    </section>
  )
}

type Filter = 'transit' | 'topup' | 'all'

export function Rides({ report, settings, update }: { report: MonthReport; settings: Settings; update: (s: Partial<Settings>) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [term, setTerm] = useState('')
  const [limit, setLimit] = useState(20)
  const rows = report.transactions.filter((t) => {
    if (term && !`${t.location}${t.provider}${t.time}`.replaceAll('臺', '台').includes(term.replaceAll('臺', '台'))) return false
    if (filter === 'topup') return isTopUp(t)
    return filter === 'all' || (!isTopUp(t) && modeOf(t, settings.overrides) !== 'other')
  })
  const providers = [...new Map(report.transactions.filter((t) => !isTopUp(t)).map((t) => [t.provider, t])).values()]
  const fares = new Map(report.held?.rides.map((r) => [r.t.id, r.fare - r.discount]))
  return (
    <section id="rides" aria-labelledby="rides-title" className={SHELL}>
      <Heading id="rides" title={`${monthLabel(report.month)}的每一次嗶`} />
      <Reveal className="panel p-5 sm:p-6">
        <details className="group mb-5 rounded-2xl bg-sky p-4">
          <summary className="flex min-h-8 list-none items-center justify-between font-bold transition-colors hover:text-blue">業者分類不對？在這裡修正<ChevronDown className="transition-transform duration-300 group-open:rotate-180" /></summary>
          <p className="mt-2 text-sm text-soft">分類是依業者名稱推測的，會影響回饋計算，尤其是國道客運和市區公車。</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {providers.map((t) => (
              <div key={t.provider} className="flex items-center justify-between gap-3 text-sm font-bold">
                <span className="min-w-0 truncate">{t.provider || '未標示業者'}</span>
                <Select label={t.provider || '未標示業者'} value={settings.overrides[t.provider] ?? 'auto'} groups={MODE_GROUPS} className="field !w-44 shrink-0 !py-2" onChange={(mode) => {
                  const { [t.provider]: _, ...rest } = settings.overrides
                  update({ overrides: mode === 'auto' ? rest : { ...rest, [t.provider]: mode } })
                }} />
              </div>
            ))}
          </div>
        </details>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Segmented label="紀錄類型" value={filter} onChange={setFilter} options={[{ value: 'all', label: '全部' }, { value: 'transit', label: '搭乘' }, { value: 'topup', label: '加值' }]} />
          <label className="relative min-w-52 flex-1"><span className="sr-only">搜尋地點或業者</span><Search size={18} className="absolute top-1/2 left-4 -translate-y-1/2 text-soft" /><input className="field !rounded-full !pl-11" placeholder="搜尋地點或業者" value={term} onChange={(e) => setTerm(e.target.value)} /></label>
        </div>
        <ul>
          <AnimatePresence initial={false} mode="popLayout">
            {rows.slice(0, limit).map((t) => (
              <motion.li key={t.id} layout="position" initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} exit={{ opacity: 0, x: 24 }} whileHover={{ x: 6 }} className="flex items-center gap-4 border-b border-rule py-3 last:border-0">
                <span className="num w-24 shrink-0 text-sm text-soft">{t.time.slice(5, 10).replace('-', '/')} {t.time.slice(11, 16)}</span>
                <span className="min-w-0 flex-1"><b className="block truncate">{t.location || t.provider}</b><span className="block truncate text-sm text-soft">{isTopUp(t) ? t.kind : MODES[modeOf(t, settings.overrides)].label}　{t.provider}</span></span>
                <span className="text-right"><b className={`num text-lg ${isTopUp(t) ? 'text-[#0a6b4e]' : ''}`}>{t.amount === 0 ? '' : isTopUp(t) ? '+' : '−'}{yuan(t.amount)}</b><span className="num block text-sm text-soft">{fares.has(t.id) ? `原價約 ${yuan(fares.get(t.id)!)}` : `餘額 ${t.balance}`}</span></span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {!rows.length && <p className="py-8 text-center text-soft">沒有符合的紀錄。</p>}
        {rows.length > limit && <Button tone="plain" className="mt-4 w-full" onClick={() => setLimit(limit + 30)}>再看 {Math.min(30, rows.length - limit)} 筆</Button>}
      </Reveal>
    </section>
  )
}
