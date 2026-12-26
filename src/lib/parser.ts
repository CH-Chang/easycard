import type { CardHistory, Transaction } from './types'

const TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
const STATIC_ALERTS = ['請輸入正確起迄日期', '語音播放次數已達上限', '系統忙碌中，請重新載入驗證碼後再試', '驗證失敗，請稍後再試']

export class ParseError extends Error {}

const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

function toNumber(text: string, required: boolean): number {
  const value = text.replace(/[,$\s]/g, '')
  if (!value && !required) return 0
  if (!/^-?\d+$/.test(value)) throw new ParseError('交易欄位格式和預期不同，悠遊卡網站可能已改版')
  return Number(value)
}

function toRow(cells: string[], index: number): Transaction {
  if (cells.length < 10) throw new ParseError('交易欄位數量和預期不同，悠遊卡網站可能已改版')
  return {
    id: `${cells[0]}#${index}`,
    time: cells[0],
    kind: cells[1],
    location: cells[2],
    amount: toNumber(cells[3], true),
    balance: toNumber(cells[4], true),
    tripCount: toNumber(cells[7], false),
    tripAmount: toNumber(cells[8], false),
    provider: cells[9],
  }
}

function build(rows: string[][], text: string, period?: { start: string; end: string }): CardHistory {
  const transactions = rows.map(toRow)
  const printed = text.match(/(\d{4}-\d{2}-\d{2})\s*[～~]\s*(\d{4}-\d{2}-\d{2})/)
  const days = transactions.map((t) => t.time.slice(0, 10)).sort()
  const known = period ?? (printed ? { start: printed[1], end: printed[2] } : undefined)
  return {
    start: known?.start ?? days[0],
    end: known?.end ?? days[days.length - 1],
    exactPeriod: Boolean(known),
    expiry: text.match(/卡片到期日[：:]\s*(\d{4}-\d{2}-\d{2})/)?.[1] ?? null,
    transactions,
  }
}

function siteMessage(doc: Document): string {
  const parts: string[] = []
  let afterButton = false
  for (const el of doc.querySelectorAll('.column_left > *')) {
    if (afterButton && !/^(SCRIPT|STYLE)$/.test(el.tagName)) {
      const copy = el.cloneNode(true) as Element
      copy.querySelectorAll('script, style, button').forEach((s) => s.remove())
      parts.push(clean(copy.textContent))
    }
    if (el.classList.contains('csp008')) afterButton = true
  }
  for (const script of doc.querySelectorAll('script'))
    for (const m of (script.textContent ?? '').matchAll(/alert\(\s*(["'])(.*?)\1/g)) parts.push(m[2].trim())
  return [...new Set(parts)].filter((p) => p && !STATIC_ALERTS.includes(p)).join(' ')
}

/** Shape of a page without rows, for bug reports. Holds no personal data. */
function describe(html: string, doc: Document, period?: { start: string; end: string }): string {
  const has = (value: unknown) => (value ? 1 : 0)
  return [
    `len${html.length}`,
    `form${has(doc.querySelector('#cardIdInput'))}`,
    `card${has(doc.querySelector('#cardIdInput')?.getAttribute('value'))}`,
    `period${has(period && html.includes(`${period.start}～${period.end}`))}`,
    `exp${has(doc.querySelector('#card_exp_date'))}`,
    `pg${doc.querySelectorAll('div[id^="pg"]').length}`,
    `tr${doc.querySelectorAll('tr').length}`,
    `td${doc.querySelectorAll('td').length}`,
  ].join('-')
}

/** Parses the result page. Every result page is in the one document. */
export function parseHtml(html: string, period?: { start: string; end: string }, trace = ''): CardHistory {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const rows = [...doc.querySelectorAll('div[id^="pg"] tr')]
    .map((tr) => [...tr.querySelectorAll('td')].map((td) => clean(td.textContent)))
    .filter((cells) => cells.length > 0)
  if (!rows.length) {
    const message = siteMessage(doc)
    throw new ParseError(message ? `悠遊卡官網回覆：${message}` : `官網沒有回傳交易，也沒有說明原因。請確認卡號和生日（非記名卡要留空），再試一次。診斷碼：${describe(html, doc, period)}${trace && `-${trace}`}`)
  }
  return build(rows, clean(doc.body.textContent), period)
}

/** Parses rows copied from the page, where cells are separated by tabs. */
export function parseText(text: string): CardHistory {
  if (/<t[dr][\s>]/i.test(text)) return parseHtml(text)
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.split('\t').map(clean))
    .filter((cells) => TIME.test(cells[0]))
  if (!rows.length) throw new ParseError('沒有讀到交易紀錄，請從官網結果頁全選複製，或改用存檔匯入')
  return build(rows, clean(text))
}
