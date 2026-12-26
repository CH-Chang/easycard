import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { ArrowUpRight, FileUp, LoaderCircle, Nfc, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { addDays, addMonths, monthStart, taipeiToday } from '../lib/dates'
import { parseHtml, parseText } from '../lib/parser'
import { fetchCaptcha, RelayError, submitQuery, type Captcha } from '../lib/relay'
import type { CardHistory } from '../lib/types'
import { Button, Segmented } from './ui'

const OFFICIAL = 'https://ezweb.easycard.com.tw/search/CardSearch.php'
type Tab = 'live' | 'import'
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

function LiveForm({ card, setCard, setBusy, onResult, toImport }: { card: string; setCard: (v: string) => void; setBusy: (v: boolean) => void; onResult: OnResult; toImport: () => void }) {
  const [birthday, setBirthday] = useState('')
  const [range, setRange] = useState<'date3m' | 'date1y'>('date3m')
  const [captcha, setCaptcha] = useState<Captcha | null>(null)
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ text: string; offline: boolean } | null>(null)
  const answerRef = useRef<HTMLInputElement>(null)

  useEffect(() => setBusy(loading), [loading, setBusy])
  useEffect(() => { if (captcha) answerRef.current?.focus() }, [captcha])

  const fail = (e: unknown) => {
    const offline = e instanceof RelayError && ['offline', 'upstream', 'internal'].includes(e.code)
    setError({ text: e instanceof Error ? e.message : '查詢失敗，請再試一次', offline })
  }
  const load = async () => {
    setAnswer('')
    setCaptcha(await fetchCaptcha())
  }
  const run = async (task: () => Promise<void>) => {
    setLoading(true)
    setError(null)
    try { await task() } catch (e) { fail(e) } finally { setLoading(false) }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{1,16}$/.test(card)) return setError({ text: '請輸入卡片上的卡號，最多 16 碼數字', offline: false })
    if (!/^(\d{4})?$/.test(birthday)) return setError({ text: '生日請填月日四碼，例如 7 月 10 日填 0710', offline: false })
    if (!captcha) return void run(load)
    if (!answer.trim()) return setError({ text: '請輸入圖中的驗證碼', offline: false })
    void run(async () => {
      const today = taipeiToday()
      const end = addDays(today, -1)
      // The official page defines three months as 92 days before yesterday.
      const period = { end, start: range === 'date3m' ? addDays(end, -92) : monthStart(addMonths(today.slice(0, 7), -11)) }
      try {
        const { html, lost, trace } = await submitQuery({ session: captcha.session, cardId: card, birthday, captcha: answer.trim().normalize('NFKC'), range, ...period })
        if (lost) throw new Error('和悠遊卡官網的連線中斷了，請用新的驗證碼再查一次')
        onResult(parseHtml(html, period, trace), card.slice(-4))
        setCaptcha(null)
      } catch (err) {
        // A captcha works once, so every retry needs a new one.
        await load().catch(() => setCaptcha(null))
        throw err
      }
    })
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <label className="grid gap-1.5 text-sm font-bold">卡片外觀卡號
          <input className="field num text-lg font-medium" inputMode="numeric" autoComplete="off" placeholder="16 碼數字" value={card} onChange={(e) => setCard(e.target.value.normalize('NFKC').replace(/\D/g, '').slice(0, 16))} />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">生日月日
          <input className="field num text-lg font-medium" inputMode="numeric" autoComplete="off" placeholder="0710" value={birthday} onChange={(e) => setBirthday(e.target.value.normalize('NFKC').replace(/\D/g, '').slice(0, 4))} />
        </label>
      </div>
      <p className="-mt-2 text-sm text-soft">沒有記名的卡，生日留空即可。</p>
      <Segmented label="查詢期間" value={range} onChange={setRange} options={[{ value: 'date3m', label: '近三個月' }, { value: 'date1y', label: '近一年' }]} />
      <AnimatePresence>
        {captcha && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="-mx-2 overflow-hidden px-2">
            <div className="flex items-end gap-3 py-2">
              <motion.img key={captcha.session} initial={{ rotateX: 90 }} animate={{ rotateX: 0 }} src={captcha.image} alt="驗證碼圖片" className="h-13 w-32 shrink-0 rounded-xl sm:w-40 bg-white object-contain ring-2 ring-rule" />
              <motion.button type="button" aria-label="換一張驗證碼" disabled={loading} onClick={() => void run(load)} whileHover={{ rotate: 90 }} whileTap={{ rotate: 360, scale: 0.85 }} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sky text-blue"><RefreshCw size={20} /></motion.button>
              <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-bold">驗證碼
                <input ref={answerRef} className="field num text-lg font-medium" autoComplete="off" value={answer} onChange={(e) => setAnswer(e.target.value)} />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <ErrorNote key={error.text} text={error.text} />}
      {error?.offline && <Button tone="plain" onClick={toImport}>改用官網結果匯入</Button>}
      <Button type="submit" disabled={loading} className="min-h-13 text-lg">
        {loading ? <LoaderCircle className="animate-spin" /> : <Nfc />}
        {loading ? '連線中' : captcha ? '查詢紀錄' : '取得驗證碼'}
      </Button>
    </form>
  )
}

function ImportForm({ onResult }: { onResult: OnResult }) {
  const [text, setText] = useState('')
  const [last, setLast] = useState('')
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const read = (content: string) => {
    try { setError(''); onResult(parseText(content), last) } catch (e) { setError(e instanceof Error ? e.message : '無法讀取') }
  }
  const readFile = async (file: File | undefined) => { if (file) read(await file.text()) }
  return (
    <div className="grid gap-4">
      <ol className="grid list-decimal gap-1 pl-5 text-sm text-soft marker:font-bold marker:text-blue">
        <li>到 <a className="link" href={OFFICIAL} target="_blank" rel="noreferrer">悠遊卡官網<ArrowUpRight className="inline" size={14} /></a> 查詢，期間選到涵蓋整個上個月。</li>
        <li>在結果頁按 Ctrl＋S 存檔，把 .html 檔拖進來。</li>
      </ol>
      <motion.label
        animate={{ scale: over ? 1.03 : 1 }}
        whileHover={{ scale: 1.015 }}
        whileTap={{ scale: 0.98 }}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void readFile(e.dataTransfer.files[0]) }}
        className={`group grid cursor-pointer place-items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center font-bold transition-colors focus-within:border-blue ${over ? 'border-blue bg-blue/10' : 'border-[#8fa9c0] hover:border-blue hover:bg-blue/5'}`}
      >
        <FileUp className="text-blue transition-transform duration-300 group-hover:-translate-y-1.5" />
        把存好的檔案拖到這裡，或點一下選擇
        <input type="file" accept=".html,.htm,.txt" className="sr-only" onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = '' }} />
      </motion.label>
      <label className="grid gap-1.5 text-sm font-bold">也可以貼上複製的表格（只會有畫面上那一頁）
        <textarea rows={2} className="field font-normal" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex items-end gap-3">
        <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-bold">卡號末四碼（分辨多張卡用，可不填）
          <input className="field num text-lg font-medium" inputMode="numeric" value={last} onChange={(e) => setLast(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        </label>
        <Button disabled={!text.trim()} onClick={() => read(text)}>讀取貼上內容</Button>
      </div>
      {error && <ErrorNote key={error} text={error} />}
    </div>
  )
}

export function Hero({ onResult, onDemo }: { onResult: OnResult; onDemo: () => void }) {
  const [tab, setTab] = useState<Tab>('live')
  const [card, setCard] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <section id="query" className="overflow-x-clip mx-auto grid min-h-svh max-w-6xl items-center gap-x-14 gap-y-4 px-5 pt-24 pb-14 lg:grid-cols-2">
      <div className="lg:self-end">
        <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 16 }} className="text-[2.6rem] leading-[1.15] font-black sm:text-6xl">
          上個月通勤，<br /><span className="text-blue">划算嗎？</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4 max-w-md text-lg text-soft">
          用悠遊卡紀錄，算出你拿回多少、該不該買月票，還有哪些回饋沒領。
        </motion.p>
      </div>
      <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 90, damping: 17, delay: 0.12 }} className="panel p-5 sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="mb-5"><Segmented label="取得紀錄的方式" value={tab} onChange={setTab} options={[{ value: 'live', label: '輸入卡號查詢' }, { value: 'import', label: '匯入官網結果' }]} /></div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, x: tab === 'live' ? -30 : 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: tab === 'live' ? 30 : -30 }} transition={{ duration: 0.2 }}>
            {tab === 'live' ? <LiveForm {...{ card, setCard, setBusy, onResult }} toImport={() => setTab('import')} /> : <ImportForm onResult={onResult} />}
          </motion.div>
        </AnimatePresence>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-sm text-soft">
          <span>卡號、生日只用來向悠遊卡官網查詢，不會儲存。</span>
          <button type="button" className="link min-h-11" onClick={onDemo}>先看示範資料</button>
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, rotate: -9, x: -90 }} animate={{ opacity: 1, rotate: -4, x: 0 }} transition={{ type: 'spring', stiffness: 70, damping: 14, delay: 0.2 }} className="lg:self-start">
        <FloatingCard number={card} busy={busy} />
      </motion.div>
    </section>
  )
}
