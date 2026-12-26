import { useEffect, useState } from 'react'
import { exitApp, watchBack } from '../lib/back'
import { Sheet } from './Sheet'
import { Button } from './ui'

/** Asks before the back button leaves the app, because the queried rides are lost then. */
export function ExitPrompt({ hasResult }: { hasResult: boolean }) {
  const [open, setOpen] = useState(false)
  useEffect(() => watchBack(() => setOpen(true)), [])
  return (
    <Sheet open={open} title="要離開嗎？" onClose={() => setOpen(false)}>
      <p className="text-soft">{hasResult ? '這次查到的搭乘紀錄不會保留，下次要重新查詢。' : '查過的卡片會留著，下次點一下就能查。'}</p>
      <div className="mt-5 flex gap-2">
        <Button tone="plain" className="flex-1" onClick={() => void exitApp()}>離開</Button>
        <Button className="flex-1" data-first onClick={() => setOpen(false)}>留下</Button>
      </div>
    </Sheet>
  )
}
