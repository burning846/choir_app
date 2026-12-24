export const speeds = [0.5, 0.75, 0.85, 1, 1.25, 1.5, 2]
export const minLoop = 0.5
export type Segment = { start: number; end: number }

export function segment(a: number | null, b: number | null, duration: number): Segment | null {
  if (a === null || b === null || !Number.isFinite(duration) ||
      !Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b > duration || b - a < minLoop) return null
  return { start: a, end: b }
}

export function inside(time: number, range: Segment) {
  return time >= range.start && time < range.end
}
