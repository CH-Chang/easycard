import { useState, type FormEvent } from 'react'
import { checkCard, digits, type SavedCard } from '../lib/cards'
import { Button } from './ui'

/** `fixedNumber` hides the number when it is already known. */
export function CardForm({ card, others, fixedNumber, save }: { card: SavedCard; others: SavedCard[]; fixedNumber: boolean; save: (c: SavedCard) => void }) {
  const [draft, setDraft] = useState(card)
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const problem = checkCard(draft.id, draft.birthday) || (others.some((c) => c.id === draft.id) ? '這張卡片已經存過了' : '')
    if (problem) return setError(problem)
    save({ ...draft, name: draft.name?.trim() || undefined })
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {!fixedNumber && (
        <label className="grid gap-1.5 text-sm font-bold">卡片外觀卡號
          <input data-first="" className="field num text-lg font-medium" inputMode="numeric" autoComplete="off" placeholder="16 碼數字" value={draft.id} onChange={(e) => setDraft({ ...draft, id: digits(e.target.value, 16) })} />
        </label>
      )}
      <label className="grid gap-1.5 text-sm font-bold">生日月日（沒有記名的卡留空）
        <input data-first={fixedNumber ? '' : undefined} className="field num text-lg font-medium" inputMode="numeric" autoComplete="off" placeholder="0710" value={draft.birthday} onChange={(e) => setDraft({ ...draft, birthday: digits(e.target.value, 4) })} />
      </label>
      <label className="grid gap-1.5 text-sm font-bold">名稱（可不填）
        <input className="field text-lg font-medium" autoComplete="off" maxLength={12} placeholder="例如：上班用" value={draft.name ?? ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>
      {error && <p role="alert" className="font-bold text-[#a3231a]">{error}</p>}
      <Button type="submit" className="min-h-13 text-lg">儲存卡片</Button>
    </form>
  )
}
