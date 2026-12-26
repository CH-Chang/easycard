import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useBack } from '../lib/back'

/** Opens it as a modal and starts at the current choice, not at the close button. */
function show(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return
  dialog.showModal()
  dialog.querySelector<HTMLElement>('[aria-selected=true], [data-first]')?.focus()
}

/** A modal that slides up from the bottom. Back, Escape and a tap outside close it. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const id = useId()
  useBack(open, onClose)
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.dialog
          ref={show}
          aria-labelledby={id}
          onCancel={(e) => { e.preventDefault(); onClose() }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          className="sheet fixed inset-x-0 top-auto bottom-0 m-0 mx-auto w-full max-w-xl rounded-t-3xl bg-white text-base text-ink shadow-high"
        >
          <div className="max-h-[80vh] overflow-y-auto overscroll-contain p-5 pb-[calc(var(--inset-bottom)+1.25rem)]">
            <div className="mb-2 flex items-center justify-between">
              <h2 id={id} className="text-xl font-black">{title}</h2>
              <button type="button" aria-label="關閉" onClick={onClose} className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-soft transition active:scale-90 active:bg-sky"><X aria-hidden size={20} /></button>
            </div>
            {children}
          </div>
        </motion.dialog>
      )}
    </AnimatePresence>,
    document.body,
  )
}
