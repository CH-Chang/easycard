/**
 * The app's own icons. Each is drawn like a route map: one rounded line on a
 * 24 px grid, with a yellow station that marks the point of the icon.
 */
import { motion } from 'motion/react'
import type { ReactNode } from 'react'

interface IconProps { active?: boolean; size?: number }

/** The lines draw themselves when the icon becomes active. */
function Line({ d, active }: { d: string; active?: boolean }) {
  return <motion.path key={active ? 'on' : 'off'} d={d} initial={{ pathLength: active ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55, ease: 'easeInOut' }} />
}

function Frame({ size = 26, active, station: [cx, cy], children }: IconProps & { station: [number, number]; children: ReactNode }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
      <motion.circle cx={cx} cy={cy} fill="#ffc53d" stroke="currentColor" strokeWidth={1.5} initial={false} animate={{ r: active ? 2.9 : 2.2 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} />
    </svg>
  )
}

/** A magnifier that has found a station on the line. */
export const QueryIcon = (p: IconProps) => (
  <Frame {...p} station={[13, 8.5]}>
    <Line {...p} d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15ZM16 16l5 5" />
    <Line {...p} d="M6.2 12.5h2.3l4.5-4" />
  </Frame>
)

/** A torn ticket with money coming back. */
export const RebateIcon = (p: IconProps) => (
  <Frame {...p} station={[16.5, 12]}>
    <Line {...p} d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5V15a3 3 0 0 0 0-6V6.5A1.5 1.5 0 0 1 4 5Z" />
    <Line {...p} d="M12.8 12H8.2m2-2.4L7.8 12l2.4 2.4" />
  </Frame>
)

/** Two cards, the front one carrying a line. */
export const CardsIcon = (p: IconProps) => (
  <Frame {...p} station={[13.8, 16.2]}>
    <Line {...p} d="M4 8.5h13A1.5 1.5 0 0 1 18.5 10v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19v-9A1.5 1.5 0 0 1 4 8.5Z" />
    <Line {...p} d="M6.5 4h13a2 2 0 0 1 2 2v9" />
    <Line {...p} d="M2.5 12.5h4.8l3.7 3.7h2.8" />
  </Frame>
)

/** A station sign whose dot is the letter i. */
export const AboutIcon = (p: IconProps) => (
  <Frame {...p} station={[12, 7.4]}>
    <Line {...p} d="M6 2.5h12A2.5 2.5 0 0 1 20.5 5v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 15V5A2.5 2.5 0 0 1 6 2.5Z" />
    <Line {...p} d="M12 11.5v2.5" />
    <Line {...p} d="M12 17.5v4M8 21.5h8" />
  </Frame>
)

/** A card sending waves to a reader. */
export const ScanIcon = (p: IconProps) => (
  <Frame {...p} station={[8.5, 12]}>
    <Line {...p} d="M8.5 5H4a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 4 19h4.5" />
    <Line {...p} d="M12.5 8.5a5 5 0 0 1 0 7" />
    <Line {...p} d="M15.8 5.8a9 9 0 0 1 0 12.4" />
    <Line {...p} d="M19 3.2a13 13 0 0 1 0 17.6" />
  </Frame>
)
