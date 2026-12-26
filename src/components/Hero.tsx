import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { LoaderCircle, Nfc, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { checkCard, digits, rememberCard, type SavedCard } from '../lib/cards'
import { addDays, addMonths, monthStart, taipeiToday } from '../lib/dates'
import { fetchCaptcha, submitQuery, type Captcha } from '../lib/easycard'
import { parseHtml } from '../lib/parser'
import type { CardHistory } from '../lib/types'
import { ScanIcon } from './icons'
import { Legal } from './Legal'
import { Sheet } from './Sheet'
import { SavedCards } from './SavedCards'
import { Button, Segmented } from './ui'

type OnResult = (history: CardHistory, card: string) => void

function FloatingCard({ number, busy }: { number: string; busy: boolean }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const spring = { stiffness: 140, damping: 15 }
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-20, 20]), spring)
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [16, -16]), spring)
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    x.set((e.clientX - box.left) / box.width - 0.5)
    y.set((e.clientY - box.top) / box.height - 0.5)
  }
  const digits = number.padEnd(16, '•').slice(0, 16)
  return (
    <div aria-hidden className="relative mx-auto grid w-full max-w-md place-items-center py-10 [perspective:1100px]" onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0) }}>
      {[0, 0.85, 1.7].map((delay) => (
        <span key={delay} className="wave absolute h-72 w-72 rounded-full border-4 border-blue/50" style={{ animationDelay: `${delay}s`, animationDuration: busy ? '1s' : undefined }} />
      ))}
      <div className="bob w-full">
        <motion.div style={{ rotateX, rotateY }} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} className="relative aspect-[1.586] w-full overflow-hidden rounded-[1.6rem] bg-ink text-white shadow-high">
          <svg viewBox="0 0 400 252" className="absolute inset-0 h-full w-full">
            <g fill="none" strokeWidth="14" strokeLinejoin="round">
              <path d="M-10 60 H150 L215 125 H410" stroke="#0b6fc2" />
              <path d="M-10 205 H95 L195 105 V-10" stroke="#0e9068" />
              <path d="M300 -10 V70 L250 120 V262" stroke="#e0453a" />
            </g>
            {[[150, 60], [195, 105], [250, 125], [300, 40]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="9" fill="#fff" stroke="#12263f" strokeWidth="5" />)}
            <g className="train"><rect x="-17" y="-6" width="34" height="12" rx="5" fill="#ffc53d" /><animateMotion dur="7s" repeatCount="indefinite" rotate="auto" path="M-30 60 H150 L215 125 H430" /></g>
          </svg>
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-ink via-ink/85 to-transparent p-5 pt-14">
            <span className="num flex gap-3 text-xl font-bold sm:text-2xl">
              {[0, 4, 8, 12].map((g) => (
                <span key={g} className="flex">
                  {[...digits.slice(g, g + 4)].map((d, i) => (
                    <motion.span key={`${i}${d}`} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-[0.6em] text-center">{d}</motion.span>
                  ))}
                </span>
              ))}
            </span>
            <Nfc />
          </div>
          <span className="sheen absolute inset-0" />
        </motion.div>
      </div>
    </div>
  )
}

function ErrorNote({ text }: { text: string }) {
  return <motion.p role="alert" initial={{ x: 0, opacity: 0 }} animate={{ x: [0, -9, 8, -5, 3, 0], opacity: 1 }} className="rounded-xl bg-red/10 px-4 py-3 text-sm font-bold text-[#a3231a]">{text}</motion.p>
}

interface Shared {
  onResult: OnResult
  cards: SavedCard[]
  setCards: (update: (all: SavedCard[]) => SavedCard[]) => void
  /** A card picked on another page. A new object starts a new query. */
  wanted: SavedCard | null
  manage: () => void
  /** Missing on phones without NFC. */
  scan?: () => void
}

function LiveForm({ card, setCard, setBusy, onResult, cards, setCards, wanted, manage, scan }: Shared & { card: string; setCard: (v: string) => void; setBusy: (v: boolean) => void }) {
  const [birthday, setBirthday] = useState('')
  const [range, setRange] = useState<'date3m' | 'date1y'>('date3m')
  const [captcha, setCaptcha] = useState<Captcha | null>(null)
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)
  const answerRef = useRef<HTMLInputElement>(null)

  useEffect(() => setBusy(loading), [loading, setBusy])
  useEffect(() => {
    if (!captcha) return
    // The keyboard covers half the screen, so keep the image and the field above it.
    const reveal = () => answerRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    answerRef.current?.focus({ preventScroll: true })
    const timer = setTimeout(reveal, 350)
    window.visualViewport?.addEventListener('resize', reveal)
    return () => {
      clearTimeout(timer)
      window.visualViewport?.removeEventListener('resize', reveal)
    }
  }, [captcha])

  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : '查詢失敗，請再試一次')
  }
  const load = async () => {
    setAnswer('')
    setCaptcha(await fetchCaptcha())
  }
  const run = async (task: () => Promise<void>) => {
    setLoading(true)
    setError('')
    try { await task() } catch (e) { fail(e) } finally { setLoading(false) }
  }
  const pick = (c: SavedCard) => {
    setCard(c.id)
    setBirthday(c.birthday)
    void run(load)
  }
  const handled = useRef<SavedCard | null>(null)
  useEffect(() => {
    if (!wanted || handled.current === wanted) return
    handled.current = wanted
    pick(wanted)
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const problem = checkCard(card, birthday)
    if (problem) return setError(problem)
    if (!captcha) return void run(load)
    if (!answer.trim()) return setError('請輸入圖中的驗證碼')
    setError('')
    setAsking(true)
  }
  const query = () => {
    setAsking(false)
    if (!captcha) return
    void run(async () => {
      const today = taipeiToday()
      const end = addDays(today, -1)
      // The official page defines three months as 92 days before yesterday.
      const period = { end, start: range === 'date3m' ? addDays(end, -92) : monthStart(addMonths(today.slice(0, 7), -11)) }
      try {
        const html = await submitQuery({ captcha, answer: answer.trim().normalize('NFKC'), cardId: card, birthday, range, ...period })
        const history = parseHtml(html, period)
        setCards((all) => rememberCard(all, { id: card, birthday, queriedAt: today }))
        onResult(history, card.slice(-4))
        setCaptcha(null)
      } catch (err) {
        // A captcha works once, so every retry needs a new one.
        await load().catch(() => setCaptcha(null))
        throw err
      }
    })
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4">
      <SavedCards cards={cards} current={card} disabled={loading} pick={pick} manage={manage} />
      {scan && <Button tone="lamp" onClick={scan} disabled={loading}><ScanIcon active />感應卡片，自動帶入卡號</Button>}
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <label className="grid gap-1.5 text-sm font-bold">卡片外觀卡號
          <input className="field num text-lg font-medium" inputMode="numeric" autoComplete="off" placeholder="16 碼數字" value={card} onChange={(e) => setCard(digits(e.target.value, 16))} />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">生日月日
          <input className="field num text-lg font-medium" inputMode="numeric" autoComplete="off" placeholder="0710" value={birthday} onChange={(e) => setBirthday(digits(e.target.value, 4))} />
        </label>
      </div>
      <p className="-mt-2 text-sm text-soft">沒有記名的卡，生日留空即可。</p>
      <Segmented label="查詢期間" value={range} onChange={setRange} options={[{ value: 'date3m', label: '近三個月' }, { value: 'date1y', label: '近一年' }]} />
      <AnimatePresence>
        {captcha && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="-mx-2 overflow-hidden px-2">
            <div className="flex items-end gap-3 py-2">
              <motion.img key={captcha.token} initial={{ rotateX: 90 }} animate={{ rotateX: 0 }} src={captcha.image} alt="驗證碼圖片" className="h-13 w-32 shrink-0 rounded-xl sm:w-40 bg-white object-contain ring-2 ring-rule" />
              <motion.button type="button" aria-label="換一張驗證碼" disabled={loading} onClick={() => void run(load)} whileHover={{ rotate: 90 }} whileTap={{ rotate: 360, scale: 0.85 }} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sky text-blue"><RefreshCw size={20} /></motion.button>
              <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-bold">驗證碼
                <input ref={answerRef} className="field num text-lg font-medium" autoComplete="off" value={answer} onChange={(e) => setAnswer(e.target.value)} />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <ErrorNote key={error} text={error} />}
      <Button type="submit" disabled={loading} className="min-h-13 text-lg">
        {loading ? <LoaderCircle className="animate-spin" /> : <Nfc />}
        {loading ? '連線中' : captcha ? '查詢紀錄' : '取得驗證碼'}
      </Button>
      <Sheet open={asking} title="這不是悠遊卡官方 App" onClose={() => setAsking(false)}>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>這是個人開發的工具，與悠遊卡公司無關。</li>
          <li>卡號和生日會送到悠遊卡官網查詢，請只查自己的卡片。</li>
          <li>計算結果可能有錯，僅供參考。<b>使用風險由你自行承擔。</b></li>
        </ul>
        <p className="mt-3 text-soft">完整內容請看<Legal>使用聲明</Legal>。</p>
        <div className="mt-5 flex gap-2">
          <Button tone="plain" onClick={() => setAsking(false)}>取消</Button>
          <Button className="flex-1" data-first onClick={query}>我了解，開始查詢</Button>
        </div>
      </Sheet>
    </form>
  )
}

export function Hero({ onDemo, back, ...shared }: Shared & { onDemo: () => void; /** Reopens the last result, if there is one. */ back?: () => void }) {
  const [card, setCard] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <section id="query" className="overflow-x-clip mx-auto grid max-w-6xl grid-cols-1 items-center gap-x-14 gap-y-4 px-5 pt-[calc(var(--inset-top)+2rem)] pb-14 lg:grid-cols-2">
      <div className="lg:self-end">
        <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 16 }} className="text-[2.6rem] leading-[1.15] font-black sm:text-6xl">
          上個月通勤，<br /><span className="text-blue">划算嗎？</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4 max-w-md text-lg text-soft">
          用悠遊卡紀錄，算出你拿回多少、該不該買月票，還有哪些回饋沒領。
        </motion.p>
        {back && <Button tone="lamp" className="mt-4" onClick={back}>回到剛才的結果</Button>}
      </div>
      <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 17, delay: 0.12 }} className="panel p-5 sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <LiveForm {...{ card, setCard, setBusy }} {...shared} />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-sm text-soft">
          <span>卡號和生日只存在這支手機，用來向悠遊卡官網查詢。<Legal>使用聲明</Legal></span>
          <button type="button" className="link min-h-11" onClick={onDemo}>先看示範資料</button>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, rotate: -9, x: -90 }} animate={{ opacity: 1, rotate: -4, x: 0 }} transition={{ type: 'spring', stiffness: 70, damping: 14, delay: 0.2 }} className="lg:self-start">
        <FloatingCard number={card} busy={busy} />
      </motion.div>
    </section>
  )
}
