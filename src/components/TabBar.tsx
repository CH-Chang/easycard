import { motion } from 'motion/react'
import type { ComponentType } from 'react'
import { AboutIcon, CardsIcon, QueryIcon, RebateIcon } from './icons'

const TABS = [
  { id: 'query', label: '查詢', Icon: QueryIcon },
  { id: 'claims', label: '回饋', Icon: RebateIcon },
  { id: 'cards', label: '卡片', Icon: CardsIcon },
  { id: 'about', label: '關於', Icon: AboutIcon },
] as const satisfies { id: string; label: string; Icon: ComponentType<{ active?: boolean }> }[]

export type Tab = (typeof TABS)[number]['id']

/** `notice` lists tabs with something new, shown as a dot. */
export function TabBar({ tab, setTab, notice }: { tab: Tab; setTab: (t: Tab) => void; notice: Partial<Record<Tab, string>> }) {
  return (
    <nav aria-label="主選單" className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-white pb-[var(--inset-bottom)]">
      <ul className="mx-auto flex h-[var(--tab-bar)] max-w-xl">
        {TABS.map(({ id, label, Icon }) => {
          const active = id === tab
          return (
            <li key={id} className="flex-1">
              <motion.button type="button" aria-current={active ? 'page' : undefined} onClick={() => setTab(id)} whileTap={{ scale: 0.88 }} className={`relative grid h-full w-full place-items-center content-center gap-1 text-xs font-bold transition-colors ${active ? 'text-blue' : 'text-soft'}`}>
                <span className="relative grid h-8 w-15 place-items-center">
                  {active && <motion.span layoutId="tab" className="absolute inset-0 rounded-full bg-blue/12" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                  <span className="relative"><Icon active={active} /></span>
                  {notice[id] && <span className="absolute top-0 right-2 h-2.5 w-2.5 rounded-full bg-red ring-2 ring-white"><span className="sr-only">{notice[id]}</span></span>}
                </span>
                {label}
              </motion.button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
