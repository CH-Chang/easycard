import { motion } from 'motion/react'
import { lastFour, type SavedCard } from '../lib/cards'
import { CardFace } from './CardFace'

/** Shortcuts above the form. A tap fills it in and asks for a captcha. */
export function SavedCards({ cards, current, disabled, pick, manage }: { cards: SavedCard[]; current: string; disabled: boolean; pick: (c: SavedCard) => void; manage: () => void }) {
  if (!cards.length) return null
  return (
    <div>
      <p className="flex items-center justify-between text-sm font-bold">我的卡片，點一下直接查<button type="button" className="link -my-2 min-h-11" onClick={manage}>管理</button></p>
      <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pt-2 pb-4 [scrollbar-width:none] sm:-mx-7 sm:px-7">
        {cards.map((c) => (
          <motion.li key={c.id} layout initial={{ opacity: 0, scale: 0.7, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }} className="shrink-0">
            <motion.button
              type="button"
              disabled={disabled}
              aria-label={`使用${c.name ? `「${c.name}」` : ''}末四碼 ${lastFour(c)} 的卡片`}
              onClick={() => pick(c)}
              whileHover={{ y: -5, rotate: -1.5 }}
              whileTap={{ scale: 0.92, rotate: 2 }}
              className={`relative block h-24 w-38 overflow-hidden rounded-2xl bg-ink text-left text-white shadow-lift transition-shadow hover:shadow-high disabled:opacity-60 ${c.id === current ? 'ring-3 ring-lamp' : ''}`}
            >
              <CardFace card={c} />
            </motion.button>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}
