import { animate, motion, useInView, useReducedMotion, type HTMLMotionProps } from 'motion/react'
import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react'

const TONES = {
  primary: 'bg-blue text-white shadow-lift hover:shadow-high',
  plain: 'bg-white text-ink ring-2 ring-inset ring-rule hover:ring-blue',
  lamp: 'bg-lamp text-ink shadow-lift hover:shadow-high',
}

/** A press sends out a ring from the pointer, like a card reader. */
export function Button({ tone = 'primary', className = '', children, onPointerDown, ...props }: HTMLMotionProps<'button'> & { tone?: keyof typeof TONES; children: ReactNode }) {
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([])
  const press = (e: PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setRipples((r) => [...r, { id: e.timeStamp, x: e.clientX - box.left, y: e.clientY - box.top }])
    onPointerDown?.(e)
  }
  return (
    <motion.button
      type="button"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.95, y: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      onPointerDown={press}
      className={`relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-2.5 font-bold whitespace-nowrap transition-shadow disabled:pointer-events-none disabled:opacity-50 ${TONES[tone]} ${className}`}
      {...props}
    >
      {children}
      {ripples.map((r) => (
        <span key={r.id} className="ripple" style={{ left: r.x, top: r.y }} onAnimationEnd={() => setRipples((all) => all.filter((x) => x.id !== r.id))} />
      ))}
    </motion.button>
  )
}

/** Puts the minus sign before the dollar sign. */
export const dollars = (value: number) => `${Math.round(value) < 0 ? '-' : ''}$${Math.abs(Math.round(value)).toLocaleString('en-US')}`

export function Money({ value, className = '' }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const visible = useInView(ref, { once: true })
  const still = useReducedMotion()
  useEffect(() => {
    if (!visible || !ref.current) return
    const write = (v: number) => {
      shown.current = v
      if (ref.current) ref.current.textContent = dollars(v)
    }
    if (still) return write(value)
    const run = animate(shown.current, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1], onUpdate: write })
    return () => run.stop()
  }, [value, visible, still])
  return (
    <span className={`num ${className}`}>
      <span className="sr-only">{value} 元</span>
      <span ref={ref} aria-hidden>$0</span>
    </span>
  )
}

export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 44 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -70px' }}
      transition={{ type: 'spring', stiffness: 110, damping: 19, delay }}
    >
      {children}
    </motion.div>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-sky p-1">
      {options.map((o) => (
        <motion.button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          whileTap={{ scale: 0.93 }}
          className={`relative min-h-10 flex-1 rounded-full px-3.5 text-sm font-bold whitespace-nowrap transition-colors ${o.value === value ? 'text-white' : 'text-soft hover:text-blue'}`}
        >
          {o.value === value && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
          <span className="relative">{o.label}</span>
        </motion.button>
      ))}
    </div>
  )
}

export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="group flex min-h-11 items-center gap-3 rounded-full text-left font-bold">
      <span className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-300 ${checked ? 'justify-end bg-green' : 'justify-start bg-[#8496aa]'}`}>
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 30 }} className="h-6 w-6 rounded-full bg-white shadow transition-[width] group-hover:w-7 group-active:w-8" />
      </span>
      {children}
    </button>
  )
}

export function Heading({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <Reveal className="mb-6 max-w-2xl">
      <h2 id={`${id}-title`} className="text-3xl font-black sm:text-4xl">{title}</h2>
      {children && <p className="mt-2 text-soft">{children}</p>}
    </Reveal>
  )
}
