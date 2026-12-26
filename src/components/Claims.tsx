import { AnimatePresence, motion } from 'motion/react'
import { Check, Clock3, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { daysBetween, monthLabel } from '../lib/dates'
import { schemeOf, stateOf, type ClaimState, type LedgerEntry } from '../lib/ledger'
import { Button, Heading, Money, Reveal, Segmented } from './ui'

const shortDate = (d: string) => `${d.slice(0, 4)}/${Number(d.slice(5, 7))}/${Number(d.slice(8))}`
type View = 'todo' | 'done'

function statusText(e: LedgerEntry, state: ClaimState, today: string) {
  if (state === 'claimed') return `${shortDate(e.claimedAt!)} 標記領取`
  if (state === 'waiting') return `${shortDate(e.opens)} 開放，還要 ${daysBetween(today, e.opens)} 天`
  if (state === 'expired') return `${shortDate(e.expires)} 已過期`
  const left = daysBetween(today, e.expires)
  return left <= 45 ? `剩 ${left} 天，${shortDate(e.expires)} 到期` : `可以領了，${shortDate(e.expires)} 前有效`
}

export function Claims({ ledger, today, demo, toggle, clear }: { ledger: LedgerEntry[]; today: string; demo: boolean; toggle: (id: string) => void; clear: () => void }) {
  const [view, setView] = useState<View>('todo')
  const entries = ledger.map((e) => ({ e, state: stateOf(e, today) }))
  const sum = (s: ClaimState) => entries.filter((x) => x.state === s).reduce((n, x) => n + x.e.amount, 0)
  const order: ClaimState[] = ['ready', 'waiting', 'expired', 'claimed']
  const shown = entries
    .filter((x) => (x.state === 'claimed') === (view === 'done'))
    .sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.e.expires.localeCompare(b.e.expires))
  const done = entries.filter((x) => x.state === 'claimed').length
  return (
    <section id="claims" aria-labelledby="claims-title" className="mx-auto max-w-6xl px-5 py-14">
      <Heading id="claims" title="回饋領了沒">領完按一下蓋章。{demo ? '示範資料的標記不會保留。' : '紀錄只存在這個瀏覽器，下次打開還會在。'}</Heading>
      <Reveal className="mb-6 flex flex-wrap items-end gap-x-10 gap-y-4">
        <div><p className="flex items-center gap-2 font-bold"><span className="pulse-dot h-2.5 w-2.5 rounded-full bg-green" />現在可以領</p><Money value={sum('ready')} className="text-6xl font-bold" /></div>
        <div><p className="font-bold text-soft">還沒開放</p><Money value={sum('waiting')} className="text-3xl font-bold" /></div>
        <div><p className="font-bold text-soft">已經領到</p><Money value={sum('claimed')} className="text-3xl font-bold" /></div>
        <div className="min-w-56 sm:ml-auto"><Segmented label="領取狀態" value={view} onChange={setView} options={[{ value: 'todo', label: `未領 ${entries.length - done}` }, { value: 'done', label: `已領 ${done}` }]} /></div>
      </Reveal>
      <ul className="grid gap-4 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {shown.map(({ e, state }) => {
            const scheme = schemeOf(e)
            return (
              <motion.li key={e.id} layout initial={{ opacity: 0, scale: 0.85, rotate: -2 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, x: 140, rotate: 9 }} whileHover={{ y: -5, rotate: -0.5 }} transition={{ type: 'spring', stiffness: 260, damping: 23 }} className={`panel relative flex overflow-hidden hover:shadow-high ${state === 'expired' ? 'grayscale' : ''}`}>
                <div className="num grid w-28 shrink-0 content-center border-r-2 border-dashed border-rule bg-blue/8 p-4 text-center"><span className="text-sm font-bold text-soft">{e.month.slice(0, 4)}</span><b className="text-2xl">{monthLabel(e.month)}</b><b className="text-xl">${e.amount.toLocaleString('en-US')}</b></div>
                <span aria-hidden className="absolute -top-3 left-[6.3rem] h-6 w-6 rounded-full bg-sky" /><span aria-hidden className="absolute -bottom-3 left-[6.3rem] h-6 w-6 rounded-full bg-sky" />
                <div className="min-w-0 flex-1 p-4 pl-6">
                  <h3 className="font-bold">{scheme.name}{e.card && <span className="num ml-2 text-sm font-medium text-soft">末四碼 {e.card}</span>}</h3>
                  <p className="num mt-1 text-sm font-bold">{statusText(e, state, today)}</p>
                  <p className="mt-1 text-sm text-soft">{scheme.claim}</p>
                  <div className="mt-3">
                    {state === 'ready' && <Button onClick={() => toggle(e.id)}><Check size={18} />我領了</Button>}
                    {state === 'claimed' && <Button tone="plain" onClick={() => toggle(e.id)}><Undo2 size={18} />還沒領，改回來</Button>}
                    {state === 'waiting' && <span className="inline-flex items-center gap-2 text-sm font-bold text-soft"><Clock3 size={17} className="animate-spin [animation-duration:9s]" />等待開放</span>}
                  </div>
                </div>
                {state === 'claimed' && <motion.span aria-hidden initial={{ scale: 3, opacity: 0, rotate: 10 }} animate={{ scale: 1, opacity: 0.9, rotate: -14 }} transition={{ type: 'spring', stiffness: 420, damping: 19, delay: 0.12 }} className="absolute top-3 right-3 rounded-lg border-4 border-red px-2 py-0.5 font-black text-red">已領</motion.span>}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      {!shown.length && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="panel p-8 text-center text-soft">{view === 'done' ? '還沒有標記領取的回饋。' : '沒有待領的回饋。完整月份的回饋會自動出現在這裡。'}</motion.p>}
      {!demo && ledger.length > 0 && <button type="button" className="link mt-5 min-h-11 text-sm" onClick={clear}>清除這個瀏覽器裡的領取紀錄</button>}
    </section>
  )
}
