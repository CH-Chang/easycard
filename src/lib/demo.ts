import { addDays, addMonths, monthStart } from './dates'
import type { CardHistory, Transaction } from './types'

/** Made-up commuter: metro and bus on weekdays, a few trips on weekends, and a pass two months ago. */
export function demoHistory(today: string): CardHistory {
  const end = addDays(today, -1)
  const start = monthStart(addMonths(today.slice(0, 7), -3))
  const passMonth = addMonths(today.slice(0, 7), -2)
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rows: Omit<Transaction, 'id' | 'balance'>[] = []
  let month = ''
  let count = 0
  let total = 0
  const add = (date: string, time: string, location: string, provider: string, amount: number, kind = '扣款') => {
    if (date.startsWith(passMonth) && /捷運|首都/.test(provider) && kind === '扣款') amount = 0
    const metro = provider === '臺北捷運'
    if (metro && kind === '扣款') {
      count += 1
      total += amount
    }
    rows.push({ time: `${date} ${time}`, kind, location, amount, provider, tripCount: metro ? count : 0, tripAmount: metro ? total : 0 })
  }
  for (let date = start; date <= end; date = addDays(date, 1)) {
    if (date.slice(0, 7) !== month) {
      month = date.slice(0, 7)
      count = 0
      total = 0
      if (month === passMonth) add(date, '07:00:00', '示範捷運站', '臺北捷運', 1200, '購買定期票')
    }
    const minute = () => String(10 + Math.floor(random() * 49))
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    if (date.endsWith('-03') || date.endsWith('-18')) add(date, `07:${minute()}:11`, '示範超商', '示範超商', 1200, '加值')
    if (weekday >= 1 && weekday <= 5) {
      if (random() < 0.12) continue
      if (random() < 0.8) add(date, `08:${minute()}:21`, '307', '首都客運', 15)
      add(date, `08:59:${minute()}`, '市政府', '臺北捷運', 30)
      add(date, `18:${minute()}:42`, '江子翠', '臺北捷運', 30)
      if (random() < 0.7) add(date, `19:${minute()}:05`, '藍18', '首都客運', 15)
      if (random() < 0.25) add(date, `20:${minute()}:33`, '示範超商', '示範超商', 45 + Math.floor(random() * 90))
    } else if (random() < 0.45) {
      add(date, `11:${minute()}:10`, '淡水', '臺北捷運', 50)
      add(date, `17:${minute()}:10`, '江子翠', '臺北捷運', 50)
    }
    if (/-(08|22)$/.test(date)) add(date, `09:${minute()}:50`, '臺北轉運站', '葛瑪蘭客運', 143)
  }
  let balance = 320
  const transactions = rows.map((r, i): Transaction => {
    balance += r.kind === '加值' ? r.amount : -r.amount
    return { ...r, id: `demo-${i}`, balance }
  })
  return { start, end, exactPeriod: true, expiry: '2040-12-31', transactions: transactions.reverse() }
}
