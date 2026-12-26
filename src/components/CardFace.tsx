import { motion } from 'motion/react'
import { lastFour, type SavedCard } from '../lib/cards'

const COLORS = ['#0b6fc2', '#0e9068', '#e0453a', '#8a5ac8', '#d98a00']

/** The drawing on a saved card. The parent sets the size and clips the corners. */
export function CardFace({ card, large = false }: { card: SavedCard; large?: boolean }) {
  const last = lastFour(card)
  return (
    <>
      <svg aria-hidden viewBox="0 0 152 96" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <path d="M-5 26H70L92 48H160" fill="none" stroke={COLORS[Number(last) % COLORS.length]} strokeWidth="7" strokeLinejoin="round" />
        <circle cx="92" cy="48" r="4" fill="#fff" stroke="#12263f" strokeWidth="2" />
        <g className="train"><rect x="-9" y="-3.5" width="18" height="7" rx="3" fill="#ffc53d" /><animateMotion dur="4.5s" repeatCount="indefinite" rotate="auto" path="M-15 26H70L92 48H170" /></g>
      </svg>
      <span className={`absolute inset-x-0 bottom-0 block ${large ? 'p-5' : 'px-3.5 pb-2.5'}`}>
        {card.name && <motion.span layout="position" className={`block truncate font-bold ${large ? 'text-xl' : 'text-sm'}`}>{card.name}</motion.span>}
        <span className={`num block font-bold ${large ? 'text-2xl' : 'text-xl leading-tight'}`}>•••• {last}</span>
      </span>
      <span className="sheen absolute inset-0" />
    </>
  )
}
