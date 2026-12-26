import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

const LINES = [
  { d: 'M-60 90 H600 L740 230 H1700', color: '#0b6fc2', seconds: 26 },
  { d: 'M-60 720 H210 L460 470 H760 L1010 720 H1700', color: '#0e9068', seconds: 32 },
  { d: 'M60 -60 V560 L280 780 V1060', color: '#e0453a', seconds: 21 },
  { d: 'M1290 -60 V330 L1130 490 V700 L1330 900 V1060', color: '#d98a00', seconds: 24 },
]
const STOPS = [[180, 90], [480, 90], [1240, 230], [460, 470], [610, 470], [1130, 720], [60, 260], [60, 480], [1290, 160], [1130, 600]]

/** The network map behind the page. Trains keep running while nothing else moves. */
export function Backdrop() {
  const { scrollYProgress } = useScroll()
  const y = useSpring(useTransform(scrollYProgress, [0, 1], [0, -170]), { stiffness: 60, damping: 20 })
  return (
    <motion.svg aria-hidden style={{ y }} viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[calc(100vh+180px)] w-full">
      {LINES.map((l) => (
        <path key={l.d} d={l.d} fill="none" stroke={l.color} strokeOpacity={0.17} strokeWidth={11} strokeLinejoin="round" />
      ))}
      {STOPS.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={9} fill="#e8f0f6" stroke="#12263f" strokeOpacity={0.22} strokeWidth={4} />
      ))}
      {LINES.flatMap((l) =>
        [0, 0.5].map((offset) => (
          <g key={l.d + offset} className="train">
            <g opacity={0.75}>
              <rect x={-30} y={-9} width={60} height={18} rx={8} fill={l.color} />
              {[-20, -7, 6].map((x) => <rect key={x} x={x} y={-4} width={9} height={8} rx={2} fill="#fff" />)}
              <circle cx={23} cy={0} r={3} fill="#ffc53d" />
            </g>
            <animateMotion dur={`${l.seconds}s`} begin={`${-l.seconds * offset}s`} repeatCount="indefinite" rotate="auto" path={l.d} />
          </g>
        )),
      )}
    </motion.svg>
  )
}

const STATIONS = [
  { id: 'query', label: '查詢' },
  { id: 'verdict', label: '划不划算' },
  { id: 'rebates', label: '回饋級距' },
  { id: 'passes', label: '月票比較' },
  { id: 'claims', label: '領回饋' },
  { id: 'rides', label: '搭乘明細' },
]

/** Navigation as a line: the train marks how far the page has been scrolled. */
export function LineNav({ ids }: { ids: string[] }) {
  const stations = STATIONS.filter((s) => ids.includes(s.id))
  const [active, setActive] = useState('query')
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    // Narrow screens cannot show every station, so keep the current one in view.
    const link = nav.current?.querySelector<HTMLElement>(`[href="#${active}"]`)
    if (link) nav.current!.scrollTo({ left: link.offsetLeft - nav.current!.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' })
  }, [active])
  useEffect(() => {
    const update = () => {
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.45)
      const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4
      setActive((atEnd ? ids.at(-1) : passed.at(-1)) ?? 'query')
    }
    update()
    addEventListener('scroll', update, { passive: true })
    return () => removeEventListener('scroll', update)
  }, [ids])
  if (stations.length < 2) return null
  return (
    <motion.nav
      ref={nav}
      aria-label="頁面區段"
      initial={{ y: -80 }}
      animate={{ y: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 24 }}
      className="fixed inset-x-0 top-[calc(var(--inset-top)+0.75rem)] z-30 mx-auto w-fit max-w-[calc(100vw-1.5rem)] overflow-x-auto overflow-y-hidden rounded-full bg-white/95 [scrollbar-width:none] px-2 shadow-high"
    >
      <ol className="relative flex">
        <span aria-hidden className="absolute inset-x-8 top-[15px] h-1 rounded bg-rule" />
        {stations.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={s.id === active ? 'location' : undefined} className="group relative flex min-h-14 min-w-[4.6rem] flex-col items-center gap-1 rounded-2xl px-2 pt-2 text-xs font-bold whitespace-nowrap">
              <span className="relative grid h-[18px] w-9 place-items-center">
                <span className="h-3.5 w-3.5 rounded-full border-[3px] border-soft bg-white transition-transform duration-300 group-hover:scale-150 group-hover:border-blue group-active:scale-90" />
                {s.id === active && (
                  <motion.span layoutId="nav-train" transition={{ type: 'spring', stiffness: 260, damping: 26 }} className="absolute inset-0 flex items-center justify-center gap-1 rounded-md bg-blue">
                    <i className="h-2 w-2 rounded-[2px] bg-white" /><i className="h-2 w-2 rounded-[2px] bg-white" /><i className="h-1.5 w-1.5 rounded-full bg-lamp" />
                  </motion.span>
                )}
              </span>
              <span className={`transition-colors ${s.id === active ? 'text-blue' : 'text-soft group-hover:text-ink'}`}>{s.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </motion.nav>
  )
}

/** Fare gate flaps that open when a result arrives. */
export function Gate({ pass }: { pass: number }) {
  const [done, setDone] = useState(0)
  return (
    <AnimatePresence>
      {pass > done && (
        <motion.div key={pass} aria-hidden onAnimationComplete={() => setDone(pass)} className="pointer-events-none fixed inset-0 z-50 overflow-hidden" initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0] }} transition={{ duration: 1.25, times: [0, 0.96, 1] }}>
          {[-1, 1].map((side) => (
            <motion.div
              key={side}
              className={`absolute inset-y-0 w-[51%] bg-blue ${side < 0 ? 'left-0 rounded-r-[5rem]' : 'right-0 rounded-l-[5rem]'}`}
              initial={{ x: `${side * 105}%` }}
              animate={{ x: [`${side * 105}%`, '0%', '0%', `${side * 105}%`] }}
              transition={{ duration: 1.2, times: [0, 0.3, 0.5, 1], ease: 'easeInOut' }}
            >
              <span className={`absolute inset-y-[12%] w-3 rounded-full bg-lamp ${side < 0 ? 'right-7' : 'left-7'}`} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
