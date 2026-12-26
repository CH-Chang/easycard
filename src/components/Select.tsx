import { Check, ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Sheet } from './Sheet'

interface Group<T extends string> { name?: string; options: { value: T; label: string }[] }

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity }

function moveFocus(e: KeyboardEvent<HTMLElement>) {
  const step = STEPS[e.key]
  if (!step) return
  e.preventDefault()
  const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')]
  const to = options.indexOf(document.activeElement as HTMLElement) + step
  options[Math.max(0, Math.min(options.length - 1, to))]?.focus()
}

/** A picker that opens as a sheet, with every choice in view. */
export function Select<T extends string>({ label, value, groups, onChange, className = '', children }: {
  label: string
  value: T
  groups: Group<T>[]
  onChange: (value: T) => void
  className?: string
  /** What the trigger shows; the label of the current choice by default. */
  children?: ReactNode
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const current = groups.flatMap((g) => g.options).find((o) => o.value === value)
  return (
    <>
      <motion.button type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`${label}：${current?.label ?? ''}`} onClick={() => setOpen(true)} whileTap={{ scale: 0.96 }} className={`group flex items-center gap-1.5 font-bold ${className}`}>
        {children ?? <span className="truncate">{current?.label}</span>}
        <ChevronDown aria-hidden size={18} className={`ml-auto shrink-0 text-blue transition-transform duration-300 group-hover:translate-y-0.5 ${open ? 'rotate-180' : ''}`} />
      </motion.button>
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        <div role="listbox" aria-label={label} onKeyDown={moveFocus} className="grid gap-4">
          {groups.map((g, i) => (
            <div key={g.name ?? i} role="group" aria-labelledby={g.name && `${id}-${i}`}>
              {g.name && <p id={`${id}-${i}`} className="mb-2 text-sm font-bold text-soft">{g.name}</p>}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(6.4rem,1fr))] gap-2">
                {g.options.map((o) => {
                  const selected = o.value === value
                  return (
                    <motion.button
                      key={o.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => { onChange(o.value); setOpen(false) }}
                      whileTap={{ scale: 0.92 }}
                      className={`flex min-h-12 items-center justify-center gap-1 rounded-2xl px-2 font-bold transition-colors ${selected ? 'bg-blue text-white' : 'bg-sky hover:text-blue active:bg-rule'}`}
                    >
                      {selected && <Check aria-hidden size={16} className="shrink-0" />}{o.label}
                    </motion.button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </>
  )
}
