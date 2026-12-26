/** Rebates to collect, kept in this browser only. No rides or card numbers. */
import type { MonthReport } from './analyze'
import { SCHEMES, type SchemeId } from './rules'

export interface LedgerEntry {
  id: string
  /** Last four digits, or empty for imports without a card number. */
  card: string
  month: string
  scheme: SchemeId
  amount: number
  opens: string
  expires: string
  claimedAt: string | null
}

export type ClaimState = 'claimed' | 'waiting' | 'ready' | 'expired'

export function stateOf(e: LedgerEntry, today: string): ClaimState {
  if (e.claimedAt) return 'claimed'
  if (today < e.opens) return 'waiting'
  return today > e.expires ? 'expired' : 'ready'
}

/** Replaces the reported months of a card; what was marked as claimed stays. */
export function mergeReports(ledger: LedgerEntry[], card: string, reports: MonthReport[]): LedgerEntry[] {
  const finished = reports.filter((r) => r.complete)
  const months = new Set(finished.map((r) => r.month))
  const previous = new Map(ledger.map((e) => [e.id, e]))
  const fresh = finished.flatMap((report) =>
    report.rebates
      .filter((r) => r.amount > 0 && !r.missed)
      .map((r): LedgerEntry => {
        const id = `${card}|${report.month}|${r.scheme.id}`
        return {
          id,
          card,
          month: report.month,
          scheme: r.scheme.id,
          amount: r.amount,
          opens: r.opens,
          expires: r.expires,
          claimedAt: previous.get(id)?.claimedAt ?? null,
        }
      }),
  )
  const ids = new Set(fresh.map((e) => e.id))
  const kept = ledger.filter((e) => !ids.has(e.id) && (e.card !== card || !months.has(e.month) || e.claimedAt))
  return [...kept, ...fresh].sort((a, b) => b.month.localeCompare(a.month) || a.id.localeCompare(b.id))
}

export const schemeOf = (e: LedgerEntry) => SCHEMES.find((s) => s.id === e.scheme)!
