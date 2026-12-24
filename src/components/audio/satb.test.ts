import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PartMixer, audible, parts, startTime } from './satb'

class Clock {
  currentTime = 0
  duration = 10
  paused = true
  muted = false
  volume = 1
  playbackRate = 1
  play() { this.paused = false; return Promise.resolve() }
  pause() { this.paused = true }
  load() {}
  removeAttribute() {}
}

describe('SATB mixer', () => {
  let mixer: PartMixer
  beforeEach(() => {
    vi.stubGlobal('Audio', Clock)
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})
    mixer = new PartMixer(() => {})
    for (const part of parts) mixer.load(part, new File(['test'], part), 0.7)
  })
  afterEach(() => {
    mixer.dispose()
    vi.unstubAllGlobals()
  })

  it('plays, pauses and seeks each channel independently', () => {
    mixer.toggle('A')
    mixer.seekPart('T', 4)
    mixer.toggle('T')
    mixer.toggle('A')
    expect(parts.map(p => mixer.tracks.get(p)!.el.paused)).toEqual([true, true, false, true])
    expect(mixer.time).toBe(4)
    expect(mixer.tracks.get('A')!.el.currentTime).toBe(0)
    mixer.together()
    expect(parts.every(p => mixer.tracks.get(p)!.el.currentTime === 4)).toBe(true)
    mixer.pause()
    expect(mixer.playing).toBe(false)
  })

  it('keeps a manual mute and volume when multiple solos are cleared', () => {
    const [s, a, t, b] = parts.map(p => mixer.tracks.get(p)!)
    s.solo = a.solo = true
    t.mute = true
    b.volume = 0.32
    mixer.mix()
    expect([s, a, t, b].map(part => part.el.muted)).toEqual([false, false, true, true])
    s.solo = a.solo = false
    mixer.mix()
    expect(t.el.muted).toBe(true)
    expect(b.el.muted).toBe(false)
    expect(b.el.volume).toBe(0.32)
    expect(audible({ ...s, solo: true, mute: true }, true)).toBe(false)
  })

  it('returns to A at the loop boundary and restarts short tracks', () => {
    const short = mixer.tracks.get('B')!.el
    Object.defineProperty(short, 'duration', { value: 5 })
    mixer.loop = { start: 2, end: 8 }
    mixer.setSpeed(0.75)
    mixer.together()
    mixer.seek(6)
    expect(short.paused).toBe(true)
    const clock = mixer.tracks.get('S')!.el
    clock.currentTime = 8
    clock.ontimeupdate!(new Event('timeupdate'))
    for (const { el } of mixer.tracks.values()) {
      expect(el.paused).toBe(false)
      expect(el.playbackRate).toBe(0.75)
      expect(el.currentTime).toBe(2)
    }
  })

  it('supports a single loaded part and releases removed solo channels', () => {
    mixer.tracks.get('S')!.solo = true
    mixer.mix()
    for (const part of ['S', 'T', 'A'] as const) mixer.remove(part)
    mixer.together()
    expect(mixer.tracks.get('B')!.el.muted).toBe(false)
    expect(mixer.playing).toBe(true)
    mixer.remove('B')
    expect(mixer.playing).toBe(false)
    expect(mixer.duration).toBe(0)
  })

  it('restarts at the end and respects an active selection', () => {
    expect(startTime(9, 9, null)).toBe(0)
    expect(startTime(4, 9, { start: 2, end: 4 })).toBe(2)
    expect(startTime(3, 9, { start: 2, end: 4 })).toBe(3)
  })
})
