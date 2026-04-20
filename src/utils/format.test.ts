import { describe, expect, it } from 'vitest'
import { formatDateTime, formatDuration } from '@/utils/format'

describe('formatDuration', () => {
  it('formats seconds into mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(5)).toBe('00:05')
    expect(formatDuration(65)).toBe('01:05')
    expect(formatDuration(600)).toBe('10:00')
  })

  it('guards invalid duration values', () => {
    expect(formatDuration(-1)).toBe('00:00')
    expect(formatDuration(Number.NaN)).toBe('00:00')
  })
})

describe('formatDateTime', () => {
  it('formats timestamps into yyyy-mm-dd hh:mm', () => {
    expect(formatDateTime(new Date(2026, 3, 6, 3, 5).getTime())).toBe('2026-04-06 03:05')
  })
})
