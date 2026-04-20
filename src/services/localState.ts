function getStorage() {
  if (typeof window === 'undefined') return null
  return window.localStorage
}

type PersistEnvelope<T> = {
  state: T
  version: number
}

export function loadPersistedState<T>(key: string, fallback: T): T {
  const storage = getStorage()
  if (!storage) return fallback

  const raw = storage.getItem(key)
  if (!raw) return fallback

  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && 'state' in parsed) {
      return (parsed as PersistEnvelope<T>).state
    }
    return parsed as T
  } catch {
    return fallback
  }
}

export function savePersistedState<T>(key: string, state: T) {
  const storage = getStorage()
  if (!storage) return
  const payload: PersistEnvelope<T> = { state, version: 0 }
  storage.setItem(key, JSON.stringify(payload))
}
