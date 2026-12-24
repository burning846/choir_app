export type Position = { page: number; zoom: number; x: number; y: number }

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function readPosition(key: string): Position {
  const initial = { page: 1, zoom: 100, x: 0, y: 0 }
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null')
    if (!raw || ![raw.page, raw.zoom, raw.x, raw.y].every(Number.isFinite)) return initial
    return {
      page: Math.max(1, Math.floor(raw.page)),
      zoom: clamp(Math.round(raw.zoom), 50, 300),
      x: clamp(raw.x, 0, 1),
      y: clamp(raw.y, 0, 1),
    }
  } catch {
    return initial
  }
}

export function savePosition(key: string, position: Position) {
  try {
    localStorage.setItem(key, JSON.stringify(position))
    return true
  } catch {
    return false
  }
}
