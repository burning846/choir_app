import { inside, type Segment } from './loop'

export const parts = ['S', 'A', 'T', 'B'] as const
export type Part = typeof parts[number]
export const names = { S: '女高音', A: '女低音', T: '男高音', B: '男低音' }

export type Fader = { volume: number; mute: boolean; solo: boolean }

export function audible(fader: Fader, anySolo: boolean) {
  return !fader.mute && (!anySolo || fader.solo)
}

export function startTime(time: number, end: number, loop: Segment | null) {
  if (loop && !inside(time, loop)) return loop.start
  return time >= end ? 0 : time
}

export type Stem = Fader & {
  el: HTMLAudioElement
  name: string
  gain?: GainNode
  error: boolean
}

export function lengthOf(stem?: Stem) {
  return stem && !stem.error && Number.isFinite(stem.el.duration) ? stem.el.duration : 0
}

// In free mode every element owns its playhead. In linked mode the longest
// part supplies the clock, even when muted, so short parts can finish early.
export class PartMixer {
  readonly tracks = new Map<Part, Stem>()
  private ctx?: AudioContext
  private timer = 0
  private disposed = false
  private lastUpdate = 0
  private leader?: Stem
  private focused?: Stem
  speed = 1
  loop: Segment | null = null
  repeat = false
  error = ''

  constructor(private notify: () => void) {}

  get linked() { return !!this.leader }
  get playing() { return [...this.tracks.values()].some(t => !t.el.paused) }
  get duration() { return Math.max(0, ...[...this.tracks.values()].map(lengthOf)) }
  get time() {
    if (this.leader) return this.leader.el.currentTime
    const tracks = [...this.tracks.values()].filter(t => lengthOf(t))
    return (tracks.find(t => !t.el.paused) ?? this.focused ?? tracks.sort((a, b) => lengthOf(b) - lengthOf(a))[0])?.el.currentTime ?? 0
  }

  load(part: Part, file: File, volume: number) {
    this.remove(part)
    const el = new Audio()
    const stem: Stem = { el, name: file.name, volume, mute: false, solo: false, error: false }
    this.tracks.set(part, stem)
    el.onloadedmetadata = () => {
      stem.error = !lengthOf(stem)
      el.playbackRate = this.speed
      this.mix()
    }
    el.onerror = () => {
      stem.error = true
      stem.solo = false
      if (this.leader === stem) this.pause()
      this.mix()
    }
    el.ontimeupdate = () => { if (stem === this.leader) this.sync() }
    el.onended = () => {
      if (stem === this.leader) {
        if (this.loop || this.repeat) this.seek(this.loop?.start ?? 0)
        else this.pause()
      }
      this.notify()
    }
    el.onpause = el.onplay = () => this.notify()
    el.preload = 'auto'
    el.src = URL.createObjectURL(file)
    this.mix()
  }

  remove(part: Part) {
    const track = this.tracks.get(part)
    if (!track) return
    if (this.linked) this.pause()
    if (this.focused === track) this.focused = undefined
    const el = track.el
    el.onloadedmetadata = el.onerror = el.onended = el.ontimeupdate = el.onpause = el.onplay = null
    el.pause()
    URL.revokeObjectURL(el.src)
    el.removeAttribute('src')
    el.load()
    track.gain?.disconnect()
    this.tracks.delete(part)
    this.mix()
  }

  mix() {
    const solo = [...this.tracks.values()].some(t => t.solo && lengthOf(t))
    for (const t of this.tracks.values()) {
      t.el.muted = !audible(t, solo)
      if (t.gain) t.gain.gain.setTargetAtTime(t.el.muted ? 0 : t.volume, t.gain.context.currentTime, 0.008)
      else t.el.volume = t.volume
    }
    if (!this.disposed) this.notify()
  }

  setSpeed(rate: number) {
    this.speed = rate
    for (const { el } of this.tracks.values()) {
      el.preservesPitch = true
      el.playbackRate = rate
    }
    this.notify()
  }

  private play(t: Stem) {
    const { el } = t
    // A gain node also supports mobile browsers with fixed media-element volume.
    if (typeof AudioContext !== 'undefined') {
      try {
        this.ctx ??= new AudioContext()
        if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
        if (!t.gain) {
          const gain = this.ctx.createGain()
          gain.gain.value = el.muted ? 0 : t.volume
          this.ctx.createMediaElementSource(el).connect(gain).connect(this.ctx.destination)
          t.gain = gain
          el.volume = 1
        }
      } catch { el.volume = t.volume }
    }
    el.playbackRate = this.speed
    void el.play().catch(reason => {
      if (this.disposed || reason.name === 'AbortError') return
      this.pause()
      this.error = '无法开始播放，请检查音频格式后重试。'
      this.notify()
    })
    if (!this.timer) this.timer = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.timer = 0
    if (this.disposed) return
    if (this.linked) this.sync()
    if (now - this.lastUpdate > 100) { this.notify(); this.lastUpdate = now }
    if (this.playing && !this.timer) this.timer = requestAnimationFrame(this.tick)
  }

  private sync() {
    const clock = this.leader?.el
    if (!clock || clock.paused || clock.seeking) return
    const time = clock.currentTime
    if (this.loop && time >= this.loop.end) {
      this.seek(this.loop.start)
      return
    }
    for (const t of this.tracks.values()) {
      if (t === this.leader || t.el.seeking || time >= lengthOf(t)) continue
      if (Math.abs(t.el.currentTime - time) > 0.08) t.el.currentTime = time
    }
  }

  seekPart(part: Part, time: number) {
    const t = this.tracks.get(part)
    if (!lengthOf(t)) return
    this.leader = undefined
    this.focused = t
    t.el.currentTime = Math.min(Math.max(0, time), lengthOf(t))
    this.notify()
  }

  toggle(part: Part) {
    const t = this.tracks.get(part)
    if (!t || !lengthOf(t)) return
    this.leader = undefined
    this.focused = t
    this.error = ''
    if (t.el.paused) {
      if (t.el.ended) t.el.currentTime = 0
      this.play(t)
    } else t.el.pause()
    this.notify()
  }

  together() {
    if (this.linked) return this.pause()
    const leader = [...this.tracks.values()].sort((a, b) => lengthOf(b) - lengthOf(a))[0]
    if (!lengthOf(leader)) return
    const from = startTime(this.time, this.duration, this.loop)
    this.error = ''
    this.leader = leader
    this.focused = leader
    this.seek(from)
  }

  seek(time: number) {
    if (!this.linked) this.focused = undefined
    for (const t of this.tracks.values()) {
      const duration = lengthOf(t)
      if (!duration) continue
      t.el.currentTime = Math.min(time, duration)
      if (time >= duration) t.el.pause()
      else if (this.linked && t.el.paused) this.play(t)
    }
    this.notify()
  }

  pause() {
    this.leader = undefined
    for (const t of this.tracks.values()) t.el.pause()
    if (!this.disposed) this.notify()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.timer)
    this.pause()
    for (const part of parts) this.remove(part)
    void this.ctx?.close()
  }
}
