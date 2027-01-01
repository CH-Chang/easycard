import { ArrowLeft } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { About } from './components/About'
import { Cards } from './components/Cards'
import { Claims } from './components/Claims'
import { ExitPrompt } from './components/ExitPrompt'
import { HeldPassValue } from './components/HeldPass'
import { Hero } from './components/Hero'
import { Passes, Rebates, Rides, Verdict } from './components/Results'
import { Backdrop, Gate, LineNav } from './components/Scene'
import { Scan } from './components/Scan'
import { TabBar, type Tab } from './components/TabBar'
import { Button } from './components/ui'
import { UpdateCard, useUpdater } from './components/Update'
import { analyzeMonth, monthsOf, type Fixes, type Settings } from './lib/analyze'
import { addMonths, taipeiToday } from './lib/dates'
import { demoHistory } from './lib/demo'
import { useBack } from './lib/back'
import { rememberCard, type SavedCard } from './lib/cards'
import { mergeReports, stateOf, type LedgerEntry } from './lib/ledger'
import { nfcStatus } from './lib/nfc'
import { useStored } from './lib/stored'
import type { CardHistory } from './lib/types'

const SECTIONS = ['verdict', 'rebates', 'passes', 'rides']
const PASS_SECTIONS = ['verdict', 'held', 'rebates', 'passes', 'rides']
const DEFAULTS: Settings = { city: '台北市', resident: false, tpass: false, overrides: {} }

interface Source { history: CardHistory; card: string; demo: boolean }

export default function App() {
  const today = taipeiToday()
  const [source, setSource] = useState<Source | null>(null)
  const [month, setMonth] = useState('')
  const [tab, setTab] = useState<Tab>('query')
  const [showResult, setShowResult] = useState(false)
  const [cards, setCards] = useStored<SavedCard[]>('easycard.cards', [])
  const [wanted, setWanted] = useState<SavedCard | null>(null)
  const [scanning, setScanning] = useState(false)
  const [hasNfc, setHasNfc] = useState(false)
  const updater = useUpdater()
  useEffect(() => { void nfcStatus().then((s) => setHasNfc(s !== 'none')) }, [])
  const scan = hasNfc ? () => setScanning(true) : undefined
  const [gate, setGate] = useState(0)
  const [settings, setSettings] = useStored('easycard.settings', DEFAULTS)
  const [fixes, setFixes] = useState<Fixes>({})
  const [saved, setSaved] = useStored<LedgerEntry[]>('easycard.claims', [])
  const [demoLedger, setDemoLedger] = useState<LedgerEntry[]>([])

  const reports = useMemo(() => (source ? monthsOf(source.history).map((m) => analyzeMonth(source.history, m, { ...settings, fixes })) : []), [source, settings, fixes])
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
    navigator.vibrate?.(35)
    setGate((g) => g + 1)
    // Swap the page while the gate is closed.
    setTimeout(() => {
      setSource(next)
      setFixes({})
      setMonth(months.includes(previous) ? previous : months[0])
      setShowResult(true)
      scrollTo(0, 0)
    }, 420)
  }
  const update = (change: Partial<Settings>) => setSettings((s) => ({ ...s, ...change }))
  const toggle = (id: string) => {
    navigator.vibrate?.([15, 60, 40])
    setLedger((all) => all.map((e) => (e.id === id ? { ...e, claimedAt: e.claimedAt ? null : today } : e)))
  }
  const go = (next: Tab) => {
    // The query tab is also the way from a result back to the form.
    if (next === tab && next === 'query') setShowResult(false)
    setTab(next)
    scrollTo(0, 0)
  }
  const toForm = () => {
    setShowResult(false)
    if (demo) setSource(null)
    scrollTo(0, 0)
  }
  const query = (card: SavedCard) => {
    setWanted({ ...card })
    toForm()
    setTab('query')
  }
  const resultOpen = showResult && Boolean(report)
  useBack(tab !== 'query', () => go('query'))
  useBack(tab === 'query' && resultOpen, toForm)
  const ready = saved.filter((e) => stateOf(e, today) === 'ready').length

  return (
    <MotionConfig reducedMotion="user">
      <Backdrop />
      <Gate pass={gate} />
      <ExitPrompt hasResult={Boolean(source) && !demo} />
      <main>
        {/* Stays mounted, so a captcha and typed text survive a change of tab. */}
        <div hidden={tab !== 'query' || resultOpen}>
          <Hero
            cards={cards}
            setCards={setCards}
            wanted={wanted}
            manage={() => go('cards')}
            scan={scan}
            back={report ? () => { setShowResult(true); scrollTo(0, 0) } : undefined}
            onResult={(history, card) => show({ history, card, demo: false })}
            onDemo={() => show({ history: demoHistory(today), card: '', demo: true })}
          />
        </div>
        {tab === 'query' && resultOpen && report && (
          <div className="pt-[calc(var(--inset-top)+4.5rem)]">
            <LineNav ids={report.held ? PASS_SECTIONS : SECTIONS} />
            <div className="mx-auto -mb-8 max-w-6xl px-5 pt-5">
              <Button tone="plain" onClick={toForm}><ArrowLeft aria-hidden size={18} />{demo ? '結束示範' : '查別張卡片'}</Button>
            </div>
            <Verdict report={report} months={reports.map((r) => r.month)} month={report.month} setMonth={setMonth} settings={settings} update={update} demo={demo} />
            <HeldPassValue key={`held${report.month}`} report={report} settings={settings} update={update} setFixes={setFixes} />
            <Rebates report={report} />
            <Passes report={report} settings={settings} update={update} />
            <Rides key={report.month} report={report} settings={settings} update={update} />
          </div>
        )}
        {tab === 'claims' && <Claims ledger={ledger} today={today} demo={demo} toggle={toggle} clear={() => setSaved([])} />}
        {tab === 'cards' && <Cards cards={cards} setCards={setCards} ledger={saved} today={today} query={query} scan={scan} />}
        {tab === 'about' && <About updater={updater} />}
      </main>
      <Scan
        open={scanning}
        onClose={() => setScanning(false)}
        cards={cards}
        today={today}
        onRead={(chip) => setCards((all) => all.map((c) => (c.id === chip.id ? { ...c, passEnd: undefined, ...chip, balanceAt: today } : c)))}
        onSave={(card) => {
          setCards((all) => rememberCard(all, card))
          setScanning(false)
          if (tab === 'query') query(card)
        }}
        onQuery={(card) => {
          setScanning(false)
          query(card)
        }}
      />
      <UpdateCard updater={updater} />
      <TabBar tab={tab} setTab={go} notice={{ claims: ready ? `${ready} 筆可以領` : undefined, about: updater.release ? '有新版本' : undefined }} />
    </MotionConfig>
  )
}
