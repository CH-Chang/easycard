/** Dates are `YYYY-MM-DD` and months `YYYY-MM` strings, always Taiwan time. */
export const taipeiToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(new Date())

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function addMonths(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + count, 1)).toISOString().slice(0, 7)
}

export const monthStart = (month: string) => `${month}-01`
export const monthEnd = (month: string) => addDays(`${addMonths(month, 1)}-01`, -1)
export const monthLabel = (month: string) => `${Number(month.slice(5))} 月`

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}
