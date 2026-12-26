import { App } from '@capacitor/app'
import { useEffect, useRef } from 'react'

const layers: (() => void)[] = []

/** While active, Android's back button runs `onBack`. The layer opened last goes first. */
export function useBack(active: boolean, onBack: () => void) {
  const latest = useRef(onBack)
  useEffect(() => { latest.current = onBack })
  useEffect(() => {
    if (!active) return
    const layer = () => latest.current()
    layers.push(layer)
    return () => { layers.splice(layers.indexOf(layer), 1) }
  }, [active])
}

/** Calls `onExit` when back is pressed with nothing left to close. */
export function watchBack(onExit: () => void): () => void {
  const listener = App.addListener('backButton', () => (layers.at(-1) ?? onExit)())
  return () => { void listener.then((l) => l.remove()) }
}

export const exitApp = () => App.exitApp()
