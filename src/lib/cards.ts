export interface SavedCard {
  id: string
  /** `MMDD`, or empty for unregistered cards. */
  birthday: string
}

const LIMIT = 6

/** Puts the card first, replacing an earlier entry with the same number. */
export const rememberCard = (cards: SavedCard[], card: SavedCard) => [card, ...cards.filter((c) => c.id !== card.id)].slice(0, LIMIT)
