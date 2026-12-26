export interface SavedCard {
  id: string
  /** `MMDD`, or empty for unregistered cards. */
  birthday: string
  name?: string
  /** Day of the last successful query. */
  queriedAt?: string
  /** Read from the chip on `balanceAt`. */
  balance?: number
  balanceAt?: string
  passEnd?: string
}

export const CARD_LIMIT = 20

/** Puts the card first. An earlier entry with the same number keeps what the new one leaves out. */
export const rememberCard = (cards: SavedCard[], card: SavedCard) =>
  [{ ...cards.find((c) => c.id === card.id), ...card }, ...cards.filter((c) => c.id !== card.id)].slice(0, CARD_LIMIT)

export const lastFour = (card: SavedCard) => card.id.slice(-4)

/** Returns what is wrong with the input, or an empty string. */
export function checkCard(id: string, birthday: string): string {
  if (!/^\d{1,16}$/.test(id)) return '請輸入卡片上的卡號，最多 16 碼數字'
  if (!/^(\d{4})?$/.test(birthday)) return '生日請填月日四碼，例如 7 月 10 日填 0710'
  return ''
}

/** Keeps the digits of what was typed, also when typed in full width. */
export const digits = (text: string, length: number) => text.normalize('NFKC').replace(/\D/g, '').slice(0, length)
