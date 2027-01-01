export const MODES = {
  metro: { label: '台北捷運', hint: '含環狀線' },
  ntmetro: { label: '淡海／安坑輕軌', hint: '新北捷運' },
  tymetro: { label: '桃園捷運', hint: '機場線' },
  tcmetro: { label: '台中捷運', hint: '' },
  khmetro: { label: '高雄捷運', hint: '含輕軌' },
  bus: { label: '公車客運', hint: '市區公車、短途客運' },
  intercity: { label: '國道客運', hint: '中長途' },
  tra: { label: '台鐵', hint: '' },
  bike: { label: 'YouBike', hint: '' },
  other: { label: '其他消費', hint: '超商、停車等' },
} as const

export type Mode = keyof typeof MODES

export interface Transaction {
  id: string
  /** `YYYY-MM-DD HH:mm:ss` */
  time: string
  kind: string
  location: string
  amount: number
  /** Fare before a transfer discount, on rides with an estimated fare. */
  full?: number
  balance: number
  /** Card counters printed on metro rows: rides and full fare so far. */
  tripCount: number
  tripAmount: number
  provider: string
}

export interface CardHistory {
  start: string
  end: string
  /** False when the queried period was unknown and taken from the rows. */
  exactPeriod: boolean
  expiry: string | null
  transactions: Transaction[]
}
