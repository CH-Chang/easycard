/** Reads chip EasyCards held to the phone. The layout is documented by PinLin/holycard. */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { addDays } from './dates'

export interface ChipData {
  id: string
  balance: number
  /** Last day of the 30-day pass on the card, worked out from its first day. */
  passEnd?: string
}

const PASS_DAYS = 30

const bytesOf = (hex: string) => (hex.match(/../g) ?? []).map((b) => parseInt(b, 16))

/** Day, month and years since 1980, packed into 16 bits with the low byte first. */
function packedDate(low: number, high: number): string | null {
  const bits = low | (high << 8)
  const [day, month] = [bits & 31, (bits >> 5) & 15]
  if (!day || month < 1 || month > 12) return null
  return `${1980 + (bits >> 9)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Returns null when the answer does not look like an EasyCard. */
export function parseChip(data: string, pass: string): ChipData | null {
  const bytes = bytesOf(data)
  const id = data.slice(2, 18)
  if (bytes.length < 41 || !/^\d{16}$/.test(id)) return null
  // Signed, because a card may be overdrawn.
  const balance = ((bytes[39] | (bytes[40] << 8)) << 16) >> 16
  const record = bytesOf(pass)
  const bought = record.length >= 8 ? packedDate(record[4], record[5]) : null
  if (!bought) return { id, balance }
  // Without a start date of its own, a pass starts on the day it was bought.
  return { id, balance, passEnd: addDays(packedDate(record[6], record[7]) ?? bought, PASS_DAYS - 1) }
}

interface CardReaderPlugin {
  status(): Promise<{ status: 'ready' | 'off' | 'none' }>
  start(): Promise<void>
  stop(): Promise<void>
  openSettings(): Promise<void>
  addListener(event: 'card', listener: (e: { data: string; pass: string }) => void): Promise<PluginListenerHandle>
  addListener(event: 'failed', listener: (e: { reason: string }) => void): Promise<PluginListenerHandle>
}
const CardReader = registerPlugin<CardReaderPlugin>('CardReader')

const PROBLEMS: Record<string, string> = {
  UNSUPPORTED: '這張卡讀不到。舊款悠遊卡和聯名卡不開放讀取，請手動輸入卡號',
  MOVED: '卡片離開太快了，請貼住手機背面再試一次',
}

export const nfcStatus = () => (Capacitor.isNativePlatform() ? CardReader.status().then((r) => r.status, () => 'none' as const) : Promise.resolve('none' as const))
export const openNfcSettings = () => CardReader.openSettings()

/** Listens for cards until the returned function is called. */
export function watchCards(onCard: (card: ChipData) => void, onProblem: (message: string) => void): () => void {
  const failed = (reason: string) => onProblem(PROBLEMS[reason] ?? '讀取失敗，請再試一次')
  const listeners = [
    CardReader.addListener('card', (e) => {
      const card = parseChip(e.data, e.pass)
      if (card) onCard(card)
      else failed('UNREADABLE')
    }),
    CardReader.addListener('failed', (e) => failed(e.reason)),
  ]
  void CardReader.start()
  return () => {
    void CardReader.stop()
    listeners.forEach((l) => void l.then((handle) => handle.remove()))
  }
}
