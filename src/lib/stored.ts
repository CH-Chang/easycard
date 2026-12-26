import { useEffect, useState } from 'react'

/** State kept in the app's private storage on this phone. */
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial } catch { return initial }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* lasts until the app closes */ }
  }, [key, value])
  return [value, setValue] as const
}
