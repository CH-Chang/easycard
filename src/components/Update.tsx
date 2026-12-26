import { Download, PackageCheck, RefreshCw, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { useBack } from '../lib/back'
import { CAN_UPDATE, cancelDownload, downloadUpdate, findUpdate, installUpdate, VERSION, type Release } from '../lib/update'
import { Button } from './ui'

const mb = (bytes: number) => (bytes / 1_048_576).toFixed(1)
type Stage = 'offer' | 'downloading' | 'ready'

/** Checks for a new version at launch, and keeps the state of a download while the user changes tabs. */
export function useUpdater() {
  const [release, setRelease] = useState<Release | null>(null)
  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState<Stage>('offer')
  const [received, setReceived] = useState(0)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [status, setStatus] = useState('')

  const check = useCallback(async (manual: boolean) => {
    setChecking(true)
    setStatus('')
    try {
      const found = await findUpdate()
      if (found) {
        setRelease(found)
        setOpen(true)
      } else if (manual) setStatus('已經是最新版本')
    } catch (e) {
      // Nobody asked for the check at launch, so its failure stays quiet.
      if (manual) setStatus((e as Error).message)
    } finally {
      setChecking(false)
    }
  }, [])
  useBack(open && stage !== 'downloading', () => setOpen(false))
  useEffect(() => { if (CAN_UPDATE) void check(false) }, [check])

  const install = () => installUpdate().catch((e: Error) => {
    setError(e.message)
    setStage('offer')
  })
  const start = async () => {
    if (!release) return
    setError('')
    setReceived(0)
    setStage('downloading')
    try {
      const done = await downloadUpdate(release, setReceived)
      setStage(done ? 'ready' : 'offer')
      if (done) await install()
    } catch (e) {
      setError((e as Error).message)
      setStage('offer')
    }
  }
  return { release, open, setOpen, stage, received, error, checking, status, check, start, install }
}
export type Updater = ReturnType<typeof useUpdater>

export function UpdateStatus({ updater: { release, setOpen, checking, status, check } }: { updater: Updater }) {
  if (!CAN_UPDATE) return <p>版本 {VERSION}</p>
  return (
    <>
      <p className="num text-soft">版本 {VERSION}</p>
      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        <button type="button" disabled={checking} onClick={() => (release ? setOpen(true) : check(true))} className="inline-flex min-h-11 items-center gap-1.5 font-bold text-blue transition-transform active:scale-95 disabled:opacity-60">
          <RefreshCw aria-hidden size={16} className={checking ? 'animate-spin' : ''} />
          {checking ? '檢查中' : release ? `更新到 ${release.version}` : '檢查更新'}
        </button>
        <span role="status">{status}</span>
      </div>
    </>
  )
}

export function UpdateCard({ updater: { release, open, setOpen, stage, received, error, start, install } }: { updater: Updater }) {
  const share = release ? Math.min(1, received / release.size) : 0
  return (
      <AnimatePresence>
        {open && release && (
          <motion.section
            aria-labelledby="update-title"
            initial={{ y: '120%' }}
            animate={{ y: 0 }}
            exit={{ y: '120%' }}
            transition={{ type: 'spring', stiffness: 240, damping: 27 }}
            className="fixed inset-x-3 bottom-[calc(var(--tab-bar)+var(--inset-bottom)+0.75rem)] z-40 mx-auto max-w-md rounded-3xl bg-white p-5 text-base text-ink shadow-high ring-1 ring-rule"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="update-title" className="text-xl font-black">
                {stage === 'offer' ? `有新版本 ${release.version}` : stage === 'downloading' ? `正在下載 ${release.version}` : '下載完成，可以安裝了'}
              </h2>
              {stage !== 'downloading' && (
                <button type="button" aria-label="稍後再更新" onClick={() => setOpen(false)} className="-mt-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-soft transition active:scale-90 active:bg-sky">
                  <X aria-hidden size={20} />
                </button>
              )}
            </div>

            {stage === 'offer' && release.notes.length > 0 && (
              <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-soft">
                {release.notes.map((note) => <li key={note}>{note}</li>)}
              </ul>
            )}
            {stage === 'downloading' && (
              <div className="mt-5">
                <div role="progressbar" aria-label="下載進度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} className="relative mr-10 h-3 rounded-full bg-sky">
                  <motion.div className="absolute inset-y-0 left-0 rounded-full bg-blue" animate={{ width: `${share * 100}%` }} transition={{ ease: 'linear', duration: 0.15 }}>
                    <span aria-hidden className="absolute top-1/2 -right-10 flex h-6 w-11 -translate-y-1/2 items-center justify-center gap-1 rounded-lg bg-blue">
                      <i className="h-2.5 w-2 rounded-[2px] bg-white" /><i className="h-2.5 w-2 rounded-[2px] bg-white" /><i className="pulse-dot h-1.5 w-1.5 rounded-full bg-lamp" />
                    </span>
                  </motion.div>
                </div>
                <p className="mt-3 flex justify-between">
                  <span className="num text-2xl font-bold">{Math.round(share * 100)}%</span>
                  <span className="num self-end text-soft">{mb(received)} / {mb(release.size)} MB</span>
                </p>
              </div>
            )}
            {stage === 'ready' && <p className="mt-2 text-soft">第一次更新時，手機會先請你允許這個 App 安裝應用程式。</p>}
            {error && <p role="alert" className="mt-3 font-bold text-[#b42d25]">{error}</p>}

            <div className="mt-4 flex gap-2">
              {stage === 'offer' && <Button className="flex-1" onClick={start}><Download aria-hidden size={18} />下載並安裝（{mb(release.size)} MB）</Button>}
              {stage === 'downloading' && <Button tone="plain" className="flex-1" onClick={() => void cancelDownload()}>取消下載</Button>}
              {stage === 'ready' && <Button className="flex-1" onClick={install}><PackageCheck aria-hidden size={18} />安裝</Button>}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
  )
}
