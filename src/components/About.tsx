import { Bug, ChevronRight, Code, FileText } from 'lucide-react'
import type { ReactNode } from 'react'
import { Legal } from './Legal'
import { Page } from './Page'
import { Reveal } from './ui'
import { UpdateStatus, type Updater } from './Update'

const REPO = 'https://github.com/CH-Chang/easycard'
const PERMISSIONS = [
  ['網路', '查詢悠遊卡官網、檢查更新'],
  ['NFC', '感應卡片，讀取卡號、餘額和月票日期'],
  ['震動', '操作時的回饋'],
  ['安裝應用程式', '在 App 內更新。第一次更新時，手機才會請你允許'],
]
const ROW = 'group flex min-h-14 w-full items-center gap-3 px-5 text-left font-bold transition-colors active:bg-sky'

function RowContent({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <><span className="text-blue">{icon}</span>{children}<ChevronRight aria-hidden size={18} className="ml-auto text-soft transition-transform group-active:translate-x-1" /></>
}

function Logo() {
  return (
    <svg aria-hidden viewBox="0 0 108 108" className="h-24 w-24 shrink-0 rounded-[1.7rem] bg-blue shadow-high">
      <path d="M26 70H50L64 38H82" fill="none" stroke="#fff" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="26" cy="70" r="8" fill="#fff" /><circle cx="82" cy="38" r="8.5" fill="#ffc53d" />
      <circle r="4" fill="#ffc53d"><animateMotion dur="3.2s" repeatCount="indefinite" path="M26 70H50L64 38H82" /></circle>
    </svg>
  )
}

export function About({ updater }: { updater: Updater }) {
  return (
    <Page title="關於">
      <div className="mx-auto grid max-w-2xl gap-5">
        <Reveal className="panel flex items-center gap-5 p-5">
          <Logo />
          <div className="min-w-0"><h2 className="text-xl font-black">嗶一下划算嗎</h2><UpdateStatus updater={updater} /></div>
        </Reveal>
        <Reveal className="panel p-5">
          <h2 className="text-lg font-bold">這個 App 做什麼</h2>
          <p className="mt-2 text-soft">用你的悠遊卡搭乘紀錄，算出上個月通勤划不划算、改買月票會不會更省，並記下哪些回饋還沒領。</p>
          <h2 className="mt-5 text-lg font-bold">你的資料</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-soft">
            <li>手機直接連悠遊卡官網，開發者沒有伺服器，收不到你的資料。</li>
            <li>卡號、生日和領取紀錄只存在這支手機。</li>
            <li>搭乘紀錄不會存檔，關掉 App 就消失。</li>
          </ul>
        </Reveal>
        <Reveal className="panel p-5">
          <h2 className="text-lg font-bold">App 使用的權限</h2>
          <dl className="mt-3 grid gap-3">
            {PERMISSIONS.map(([name, use]) => <div key={name}><dt className="font-bold">{name}</dt><dd className="text-soft">{use}</dd></div>)}
          </dl>
          <p className="mt-4 text-soft">不會要求定位、相機、通訊錄或檔案權限。</p>
        </Reveal>
        <Reveal className="rounded-3xl bg-lamp/30 p-5">
          <h2 className="text-lg font-bold">非官方工具</h2>
          <p className="mt-2">這是個人開發的工具，與悠遊卡公司及各運輸業者無關。優惠規則整理於 2026 年 12 月 26 日，結果僅供參考，實際金額以各單位公告為準。使用風險由你自行承擔。</p>
        </Reveal>
        <Reveal className="panel divide-y divide-rule overflow-hidden">
          <Legal className={ROW}><RowContent icon={<FileText aria-hidden size={20} />}>使用聲明與授權</RowContent></Legal>
          <a className={ROW} href={`${REPO}/issues`} target="_blank" rel="noreferrer"><RowContent icon={<Bug aria-hidden size={20} />}>回報問題</RowContent></a>
          <a className={ROW} href={REPO} target="_blank" rel="noreferrer"><RowContent icon={<Code aria-hidden size={20} />}>原始碼</RowContent></a>
        </Reveal>
        <p className="text-center text-sm text-soft">© 2026 CH-Chang</p>
      </div>
    </Page>
  )
}
