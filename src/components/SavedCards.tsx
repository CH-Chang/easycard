import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import type { SavedCard } from '../lib/cards'

const COLORS = ['#0b6fc2', '#0e9068', '#e0453a', '#8a5ac8', '#d98a00']

/** Cards from earlier queries. A tap fills the form and asks for a captcha. */
export function SavedCards({ cards, current, disabled, pick, remove }: { cards: SavedCard[]; current: string; disabled: boolean; pick: (c: SavedCard) => void; remove: (id: string) => void }) {
  if (!cards.length) return null
  return (
    <div>
      <p className="text-sm font-bold">查過的卡片，點一下直接查</p>
      <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pt-3 pb-4 [scrollbar-width:none] sm:-mx-7 sm:px-7">
        <AnimatePresence initial={false} mode="popLayout">
          {cards.map((c) => {
            const last = c.id.slice(-4)
            const color = COLORS[Number(last) % COLORS.length]
            return (
              <motion.li key={c.id} layout initial={{ opacity: 0, scale: 0.7, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, y: 40, rotate: 12 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }} className="relative shrink-0">
                <motion.button
                  type="button"
                  disabled={disabled}
                  aria-label={`使用末四碼 ${last} 的卡片`}
                  onClick={() => pick(c)}
                  whileHover={{ y: -5, rotate: -1.5 }}
                  whileTap={{ scale: 0.92, rotate: 2 }}
                  className={`relative block h-24 w-38 overflow-hidden rounded-2xl bg-ink text-left text-white shadow-lift transition-shadow hover:shadow-high disabled:opacity-60 ${c.id === current ? 'ring-3 ring-lamp' : ''}`}
                >
                  <svg aria-hidden viewBox="0 0 152 96" className="absolute inset-0">
                    <path d="M-5 26H70L92 48H160" fill="none" stroke={color} strokeWidth="7" strokeLinejoin="round" />
                    <g className="train"><rect x="-9" y="-3.5" width="18" height="7" rx="3" fill="#ffc53d" /><animateMotion dur="4.5s" repeatCount="indefinite" rotate="auto" path="M-15 26H70L92 48H170" /></g>
                  </svg>
                  <span className="num absolute bottom-2.5 left-3.5 text-xl font-bold">•••• {last}</span>
                  <span className="sheen absolute inset-0" />
                </motion.button>
                <motion.button type="button" aria-label={`刪除末四碼 ${last} 的卡片`} onClick={() => remove(c.id)} whileHover={{ rotate: 90 }} whileTap={{ scale: 0.8 }} className="absolute -top-3 -right-3 grid h-11 w-11 place-items-center">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-ink shadow-lift"><X size={14} strokeWidth={3} /></span>
                </motion.button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </div>
  )
}
