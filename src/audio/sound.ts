let ctx: AudioContext | null = null
let enabled = true
let ambient: OscillatorNode | null = null
let ambientGain: GainNode | null = null

function ac(): AudioContext | null {
  if (!enabled) return null
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function setSoundEnabled(on: boolean): void {
  enabled = on
  if (!on) stopAmbient()
}

export function startAmbient(): void {
  const c = ac()
  if (!c || ambient) return
  const osc = c.createOscillator()
  const gain = c.createGain()
  const filter = c.createBiquadFilter()
  osc.type = 'sawtooth'
  osc.frequency.value = 42
  filter.type = 'lowpass'
  filter.frequency.value = 180
  gain.gain.value = 0.015
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(c.destination)
  osc.start()
  ambient = osc
  ambientGain = gain
}

export function stopAmbient(): void {
  try {
    ambient?.stop()
  } catch {
    /* already stopped */
  }
  ambient = null
  ambientGain = null
}

function beep(freq: number, dur: number, gain = 0.05, type: OscillatorType = 'sine'): void {
  const c = ac()
  if (!c) return
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.value = freq
  g.gain.value = gain
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur)
  osc.connect(g)
  g.connect(c.destination)
  osc.start()
  osc.stop(c.currentTime + dur)
}

export const sfx = {
  click: () => beep(880, 0.05, 0.03, 'square'),
  alert: () => {
    beep(620, 0.18, 0.06, 'square')
    setTimeout(() => beep(480, 0.22, 0.06, 'square'), 160)
  },
  ping: () => {
    beep(1400, 0.35, 0.05, 'sine')
    setTimeout(() => beep(900, 0.4, 0.03, 'sine'), 80)
  },
  launch: () => {
    beep(90, 0.5, 0.08, 'sawtooth')
    setTimeout(() => beep(60, 0.4, 0.05, 'triangle'), 120)
  },
  flood: () => beep(180, 0.4, 0.04, 'triangle'),
  hit: () => {
    beep(70, 0.6, 0.1, 'sawtooth')
    setTimeout(() => beep(40, 0.5, 0.08, 'square'), 100)
  },
  alarm: () => {
    beep(740, 0.12, 0.07, 'square')
    setTimeout(() => beep(740, 0.12, 0.07, 'square'), 180)
  },
  cavitation: () => beep(220, 0.2, 0.03, 'sawtooth'),
}

export function setAmbientLevel(level: number): void {
  if (ambientGain) ambientGain.gain.value = 0.01 + Math.min(0.04, level)
}
