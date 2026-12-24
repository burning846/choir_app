// Keep signed URLs stable during playback. Supabase signs for one hour.
export function mediaCache<T, M>(resolve: (item: T) => Promise<M>) {
  const entries = new Map<string, { value: M; expires: number }>()
  let generation = 0
  return {
    clear() {
      generation++
      entries.clear()
    },
    async read(item: T) {
      const key = JSON.stringify(item)
      const cached = entries.get(key)
      if (cached && cached.expires > Date.now()) return cached.value
      const token = generation
      const expires = Date.now() + 50 * 60_000
      const value = await resolve(item)
      if (token === generation) entries.set(key, { value, expires })
      return value
    },
    prune(items: T[]) {
      const active = new Set(items.map(item => JSON.stringify(item)))
      for (const key of entries.keys()) if (!active.has(key)) entries.delete(key)
    },
  }
}

export function createRevision() {
  let session = 0
  let revision = 0
  return {
    reset() { session++; revision++ },
    read() {
      const current = ++revision
      return () => current === revision
    },
    write() {
      const current = session
      return () => {
        if (session !== current) throw new Error('账号已切换，请重新加载')
        revision++
      }
    },
  }
}
