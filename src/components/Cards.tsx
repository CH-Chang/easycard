import { AnimatePresence, motion } from 'motion/react'
import { Nfc, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { CARD_LIMIT, lastFour, type SavedCard } from '../lib/cards'
import { stateOf, type LedgerEntry } from '../lib/ledger'
import { CardFace } from './CardFace'
import { CardForm } from './CardForm'
import { CardsIcon, ScanIcon } from './icons'
import { Page } from './Page'
import { Sheet } from './Sheet'
import { Button, dollars } from './ui'

const NEW: SavedCard = { id: '', birthday: '', name: '' }

export function Cards({ cards, setCards, ledger, today, query, scan }: { cards: SavedCard[]; setCards: (update: (all: SavedCard[]) => SavedCard[]) => void; ledger: LedgerEntry[]; today: string; query: (c: SavedCard) => void; /** Missing on phones without NFC. */ scan?: () => void }) {
  const [editing, setEditing] = useState<SavedCard | null>(null)
  const [removing, setRemoving] = useState<SavedCard | null>(null)
  const ready = (c: SavedCard) => ledger.filter((e) => e.card === lastFour(c) && stateOf(e, today) === 'ready').reduce((sum, e) => sum + e.amount, 0)
  const full = cards.length >= CARD_LIMIT
  const save = (card: SavedCard) => {
    setCards((all) => (all.some((c) => c.id === card.id) ? all.map((c) => (c.id === card.id ? card : c)) : [card, ...all]))
    setEditing(null)
  }
  return (
    <Page title="我的卡片" lead="卡號和生日只存在這支手機。查詢成功的卡片會自動存進來。">
      {scan && <Button tone="lamp" className="mb-5 min-h-13 w-full text-lg sm:w-auto" onClick={scan}><ScanIcon active />感應卡片看餘額</Button>}
      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {cards.map((c) => {
            const amount = ready(c)
            const label = c.name ? `「${c.name}」` : `末四碼 ${lastFour(c)} `
            return (
              <motion.li key={c.id} layout initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 160, rotate: 9 }} transition={{ type: 'spring', stiffness: 260, damping: 25 }} className="panel overflow-hidden">
                <motion.button type="button" aria-label={`查詢${label}的紀錄`} onClick={() => query(c)} whileTap={{ scale: 0.97 }} className="relative block aspect-[1.9] w-full overflow-hidden rounded-3xl bg-ink text-left text-white">
                  <CardFace card={c} large />
                </motion.button>
                <div className="p-4">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="font-bold">{amount > 0 ? <>可以領 <span className="num text-xl">${amount.toLocaleString('en-US')}</span></> : '沒有待領的回饋'}</span>
                    <span className="num text-sm text-soft">{c.queriedAt ? `${c.queriedAt.slice(5).replace('-', '/')} 查過` : '還沒查過'}</span>
                  </p>
                  {c.balanceAt && (
                    <p className="mt-1 flex items-baseline justify-between gap-3 text-sm text-soft">
                      <span>餘額 <b className="num text-ink">{dollars(c.balance ?? 0)}</b>{c.passEnd && c.passEnd >= today && <>　月票到 <b className="num text-ink">{c.passEnd.slice(5).replace('-', '/')}</b></>}</span>
                      <span className="num">{c.balanceAt.slice(5).replace('-', '/')} 感應</span>
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Button className="flex-1" onClick={() => query(c)}><Nfc aria-hidden size={18} />查詢</Button>
                    <Button tone="plain" aria-label={`編輯${label}`} className="!px-3.5" onClick={() => setEditing(c)}><Pencil aria-hidden size={18} /></Button>
                    <Button tone="plain" aria-label={`刪除${label}`} className="!px-3.5" onClick={() => setRemoving(c)}><Trash2 aria-hidden size={18} /></Button>
                  </div>
                </div>
              </motion.li>
            )
          })}
          <motion.li key="add" layout className="grid">
            <motion.button type="button" disabled={full} onClick={() => setEditing(NEW)} whileTap={{ scale: 0.97 }} className={`grid place-items-center content-center gap-2 rounded-3xl border-2 border-dashed border-[#8fb4d4] p-6 font-bold text-blue transition-colors active:bg-white disabled:opacity-60 ${cards.length ? 'min-h-28' : 'min-h-56'}`}>
              {cards.length ? <Plus aria-hidden /> : <CardsIcon active size={56} />}
              {full ? `最多存 ${CARD_LIMIT} 張卡片` : cards.length ? '新增卡片' : '新增第一張卡片'}
            </motion.button>
          </motion.li>
        </AnimatePresence>
      </ul>
      <Sheet open={Boolean(editing)} title={editing?.id ? '編輯卡片' : '新增卡片'} onClose={() => setEditing(null)}>
        {editing && <CardForm fixedNumber={Boolean(editing.id)} card={editing} others={cards.filter((c) => c.id !== editing.id)} save={save} />}
      </Sheet>
      <Sheet open={Boolean(removing)} title="刪除這張卡片？" onClose={() => setRemoving(null)}>
        {removing && (
          <>
            <p>會從這支手機刪除{removing.name && `「${removing.name}」`}末四碼 {lastFour(removing)} 的卡號和生日。回饋領取紀錄會留著。</p>
            <div className="mt-5 flex gap-2">
              <Button tone="plain" className="flex-1" data-first="" onClick={() => setRemoving(null)}>取消</Button>
              <Button className="flex-1 !bg-[#b52f26]" onClick={() => { setCards((all) => all.filter((c) => c.id !== removing.id)); setRemoving(null) }}>刪除</Button>
            </div>
          </>
        )}
      </Sheet>
    </Page>
  )
}
