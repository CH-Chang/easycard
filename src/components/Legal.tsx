import { useState, type ReactNode } from 'react'
import disclaimer from '../../DISCLAIMER-zhTW.md?raw'
import { Sheet } from './Sheet'

/** The file uses only headings, bullets and paragraphs. Its title and language links are left out. */
const blocks = disclaimer.replaceAll('\r\n', '\n').trim().split('\n\n').slice(2)

function Block({ text }: { text: string }) {
  if (text.startsWith('## ')) return <h3 className="mt-6 text-lg font-bold">{text.slice(3)}</h3>
  if (text.startsWith('- ')) return <ul className="mt-2 list-disc space-y-1.5 pl-5">{text.split('\n').map((item) => <li key={item}>{item.slice(2)}</li>)}</ul>
  return <p className="mt-2">{text}</p>
}

/** A text button that opens the terms, with the third-party licenses behind a second button. */
export function Legal({ className = 'link', children }: { className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [licenses, setLicenses] = useState<string | null>(null)
  const showLicenses = () => fetch('/licenses.txt').then((r) => r.text()).then(setLicenses, () => setLicenses('讀取失敗，請到 github.com/CH-Chang/easycard 查看。'))
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      <Sheet open={open} title="使用聲明" onClose={() => setOpen(false)}>
        <div className="leading-relaxed">
          {blocks.map((b) => <Block key={b} text={b} />)}
          {licenses === null
            ? <button type="button" className="link mt-5 min-h-11" onClick={showLicenses}>查看第三方授權條款</button>
            : <pre className="mt-5 rounded-2xl bg-sky p-4 font-num text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">{licenses}</pre>}
        </div>
      </Sheet>
    </>
  )
}
