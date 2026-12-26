import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import type { SavedCard } from '../lib/cards'
import { nfcStatus, openNfcSettings, watchCards, type ChipData } from '../lib/nfc'
import { CardFace } from './CardFace'
import { CardForm } from './CardForm'
import { Sheet } from './Sheet'
import { Button, Money } from './ui'

const day = (iso: string) => `${Number(iso.slice(5, 7))} 月 ${Number(iso.slice(8))} 日`

/** A card gliding to the back of a phone, again and again. */
function Hint() {
  return (
    <svg aria-hidden viewBox="0 0 240 150" className="mx-auto block w-full max-w-xs">
      {[0, 1, 2].map((i) => <motion.circle key={i} cx={150} cy={66} r={22} fill="none" stroke="#0b6fc2" strokeWidth={3} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 2.7], opacity: [0.7, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }} />)}
      <rect x={118} y={12} width={66} height={126} rx={13} fill="#12263f" /><rect x={126} y={20} width={22} height={28} rx={8} fill="#4c6079" /><circle cx={137} cy={29} r={4.5} fill="#cfdce7" /><circle cx={137} cy={40} r={3} fill="#cfdce7" />
      <motion.g animate={{ x: [-34, 34, 34, -34], rotate: [-10, 0, 0, -10] }} transition={{ duration: 3.4, repeat: Infinity, times: [0, 0.35, 0.7, 1], ease: 'easeInOut' }}>
        <rect x={58} y={50} width={86} height={54} rx={8} fill="#0b6fc2" stroke="#fff" strokeWidth={3} /><path d="M60 68H92L106 84H142" fill="none" stroke="#fff" strokeWidth={5} strokeLinejoin="round" /><circle cx={106} cy={84} r={5} fill="#ffc53d" stroke="#12263f" strokeWidth={2} />
      </motion.g>
    </svg>
  )
}

type Status = Awaited<ReturnType<typeof nfcStatus>>

function Scanner({ status, problem }: { status: Status | null; problem: string }) {
  if (status === 'off')
    return <><p>手機的 NFC 沒有打開。</p><Button className="mt-5 w-full" onClick={() => void openNfcSettings()}>前往開啟 NFC</Button></>
  return (
    <>
      <Hint />
      <p className="mt-3 text-center font-bold">把悠遊卡貼在手機背面，停一下</p>
      <p role="alert" className="mt-2 min-h-12 text-center text-sm font-bold text-[#a3231a]">{problem}</p>
      <p className="text-center text-sm text-soft">只讀取卡號、餘額和月票日期，不會更動卡片。</p>
    </>
  )
}

/** Scans a card, then shows what is on it. A new card can be saved, a saved one queried. */
export function Scan({ open, onClose, cards, today, onRead, onSave, onQuery }: {
  open: boolean
  onClose: () => void
  cards: SavedCard[]
  today: string
  /** Called with the fresh balance of a card that is already saved. */
  onRead: (c: ChipData) => void
  onSave: (c: SavedCard) => void
  onQuery: (c: SavedCard) => void
}) {
  const [chip, setChip] = useState<ChipData | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!open) return
    setChip(null)
    setProblem('')
    const check = () => void nfcStatus().then(setStatus)
    check()
    // The user may come back from the NFC settings.
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [open])
  // Keeps listening after a read: otherwise Android opens its own screen for a card that still touches the phone.
  useEffect(() => {
    if (!open || status !== 'ready') return
    return watchCards(
      (c) => {
        navigator.vibrate?.(45)
        setChip((now) => now ?? c)
      },
      (message) => setProblem(message),
    )
  }, [open, status])
  useEffect(() => { if (chip) onRead(chip) }, [chip]) // eslint-disable-line react-hooks/exhaustive-deps
  const saved = chip && cards.find((c) => c.id === chip.id)
  const scanned: SavedCard | null = chip && { birthday: '', ...saved, ...chip, balanceAt: today }
  return (
    <Sheet open={open} title={chip ? '讀到卡片了' : '感應悠遊卡'} onClose={onClose}>
      {!scanned ? <Scanner {...{ status, problem }} /> : (
        <>
          <motion.div initial={{ scale: 0.8, rotate: -5, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="relative aspect-[2.2] overflow-hidden rounded-3xl bg-ink text-white"><CardFace card={scanned} large /></motion.div>
          <dl className="my-5 flex flex-wrap gap-x-10 gap-y-3">
            <div><dt className="text-sm font-bold text-soft">目前餘額</dt><dd><Money value={chip!.balance} className="text-4xl font-bold" /></dd></div>
            {chip!.passEnd && <div><dt className="text-sm font-bold text-soft">30 天月票（推算）</dt><dd className="mt-1 text-xl font-bold">{chip!.passEnd >= today ? `用到 ${day(chip!.passEnd)}` : `${day(chip!.passEnd)} 已到期`}</dd></div>}
          </dl>
          {saved ? <Button data-first="" className="min-h-13 w-full text-lg" onClick={() => onQuery(scanned)}>查詢搭乘紀錄</Button> : <CardForm fixedNumber card={scanned} others={[]} save={onSave} />}
        </>
      )}
    </Sheet>
  )
}
