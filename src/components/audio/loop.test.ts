import { expect, it } from 'vitest'
import { inside, segment } from './loop'

it('loops from A inclusively up to B, including a selection ending at track duration', () => {
  const range = segment(0, 5, 5)!
  expect(inside(0, range)).toBe(true)
  expect(inside(4.99, range)).toBe(true)
  expect(inside(5, range)).toBe(false)
  expect(segment(1, 1.5, 10)).toEqual({ start: 1, end: 1.5 })
})

it('rejects missing, reversed, short and out-of-bounds selections', () => {
  for (const [a, b] of [[null, 1], [1, null], [2, 1], [1, 1.49], [-1, 1], [0, 7], [0, NaN]]) {
    expect(segment(a, b, 6)).toBeNull()
  }
  expect(segment(0, 1, Infinity)).toBeNull()
})
