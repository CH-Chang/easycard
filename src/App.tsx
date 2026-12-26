import { MotionConfig } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Claims } from './components/Claims'
import { Hero } from './components/Hero'
import { Passes, Rebates, Rides, Verdict } from './components/Results'
import { Backdrop, Gate, LineNav } from './components/Scene'
import { analyzeMonth, monthsOf, type Settings } from './lib/analyze'
import { addMonths, taipeiToday } from './lib/dates'
import { demoHistory } from './lib/demo'
import { mergeReports, type LedgerEntry } from './lib/ledger'
import type { CardHistory } from './lib/types'

const DEFAULTS: Settings = { city: '台北市', resident: false, tpass: false, overrides: {} }

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial } catch { return initial }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode: lasts until the tab closes */ }
  }, [key, value])
  return [value, setValue] as const
}

interface Source { history: CardHistory; card: string; demo: boolean }

export default function App() {
  const today = taipeiToday()
  const [source, setSource] = useState<Source | null>(null)
  const [month, setMonth] = useState('')
  const [gate, setGate] = useState(0)
  const [settings, setSettings] = useStored('easycard.settings', DEFAULTS)
  const [saved, setSaved] = useStored<LedgerEntry[]>('easycard.claims', [])
  const [demoLedger, setDemoLedger] = useState<LedgerEntry[]>([])

  const reports = useMemo(() => (source ? monthsOf(source.history).map((m) => analyzeMonth(source.history, m, settings)) : []), [source, settings])
  const report = reports.find((r) => r.month === month) ?? reports[0]
  const demo = source?.demo ?? false
  const ledger = demo ? demoLedger : saved
  const setLedger = demo ? setDemoLedger : setSaved

  useEffect(() => {
    if (source) (source.demo ? setDemoLedger : setSaved)((old) => mergeReports(old, source.card, reports))
  }, [source, reports, setSaved])

  const show = (next: Source) => {
    const months = monthsOf(next.history)
    const previous = addMonths(today.slice(0, 7), -1)
    setGate((g) => g + 1)
    // Swap the page while the gate is closed.
    setTimeout(() => {
      setSource(next)
      setMonth(months.includes(previous) ? previous : months[0])
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('verdict')?.scrollIntoView({ behavior: 'instant', block: 'start' })))
    }, 420)
  }
  const update = (change: Partial<Settings>) => setSettings((s) => ({ ...s, ...change }))
  const toggle = (id: string) => setLedger((all) => all.map((e) => (e.id === id ? { ...e, claimedAt: e.claimedAt ? null : today } : e)))
  const hasClaims = Boolean(source) || ledger.length > 0
  const ids = useMemo(() => ['query', ...(source ? ['verdict', 'rebates', 'passes'] : []), ...(hasClaims ? ['claims'] : []), ...(source ? ['rides'] : [])], [source, hasClaims])

  return (
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <LineNav ids={ids} />
      <Gate pass={gate} />
      <main>
        <Hero onResult={(history, card) => show({ history, card, demo: false })} onDemo={() => show({ history: demoHistory(today), card: '', demo: true })} />
        {report && <Verdict report={report} months={reports.map((r) => r.month)} month={report.month} setMonth={setMonth} city={settings.city} setCity={(city) => update({ city })} demo={demo} />}
        {report && <Rebates report={report} settings={settings} update={update} />}
        {report && <Passes report={report} settings={settings} update={update} />}
        {hasClaims && <Claims ledger={ledger} today={today} demo={demo} toggle={toggle} clear={() => setSaved([])} />}
        {report && <Rides key={report.month} report={report} settings={settings} update={update} />}
      </main>
      <footer className="mx-auto max-w-6xl px-5 pt-8 pb-12 text-sm text-soft">
        非官方工具，與悠遊卡公司無關。優惠規則整理於 2026 年 12 月 26 日，實際金額以各單位公告為準。請只查詢自己的卡片。
      </footer>
    </MotionConfig>
  )
}
