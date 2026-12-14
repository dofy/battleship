import { FRACTURE_MS } from './impact'

// One shared mixer. Only a user gesture may start audio, never a socket update.
type Cue = 'click' | 'place' | 'ready' | 'lock' | 'fire' | 'miss' | 'hit' | 'sunk' | 'win' | 'lose'
const key = 'battleship_sound'
const volume = 0.32
let enabled = true
try { enabled = localStorage.getItem(key) !== 'off' } catch { /* Session only. */ }

let mixer: { context: AudioContext; master: GainNode; noise: AudioBuffer } | undefined

export const soundEnabled = () => enabled

function unlock() {
  if (!enabled || !window.AudioContext) return
  try {
    if (!mixer) {
      const context = new AudioContext()
      const master = context.createGain()
      master.gain.value = volume
      // Leave quiet cues untouched and round off overlapping impact peaks.
      const limiter = context.createWaveShaper()
      limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => {
        const x = i / 1024 - 1
        const excess = Math.abs(x) - 0.55
        return excess <= 0 ? x : Math.sign(x) * (0.55 + 0.4 * Math.tanh(excess / 0.4))
      })
      master.connect(limiter).connect(context.destination)

      // Independent channels spread the spray and echoes around the central thud.
      const noise = context.createBuffer(2, context.sampleRate * 3, context.sampleRate)
      for (let channel = 0; channel < noise.numberOfChannels; channel++) {
        const data = noise.getChannelData(channel)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      }
      mixer = { context, master, noise }
    }
    if (mixer.context.state !== 'running') void mixer.context.resume().catch(() => {})
  } catch {
    // Browsers can block audio. Gameplay and visual feedback still work.
  }
}

export function setSound(value: boolean) {
  enabled = value
  try { localStorage.setItem(key, value ? 'on' : 'off') } catch { /* Session only. */ }
  if (value) unlock()
  if (mixer) mixer.master.gain.value = value ? volume : 0
  if (value) play('lock')
}

export function bindGameAudio() {
  function onClick(event: MouseEvent) {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest('button, [role=option]')
    if (!button || button.matches(':disabled, [role=gridcell], [data-own-sound]')) return
    play('click')
  }
  document.addEventListener('pointerdown', unlock, true)
  document.addEventListener('keydown', unlock, true)
  document.addEventListener('click', onClick, true)
  return () => {
    document.removeEventListener('pointerdown', unlock, true)
    document.removeEventListener('keydown', unlock, true)
    document.removeEventListener('click', onClick, true)
  }
}

export function play(cue: Cue, delayMs = 0) {
  if (!enabled || !mixer || document.hidden) return
  const { context, master, noise } = mixer
  const now = context.currentTime

  function envelope(start: number, duration: number, level: number, attack: number) {
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(level, start + attack)
    gain.gain.exponentialRampToValueAtTime(level * 0.32, start + duration * 0.3)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    gain.connect(master)
    return gain
  }

  function tone(
    from: number, to: number, duration: number, level: number, delay = 0,
    { type = 'sine', attack = 0.005, drop = 0 }: { type?: OscillatorType; attack?: number; drop?: number } = {},
  ) {
    const start = now + delay
    const wave = context.createOscillator()
    wave.type = type
    wave.frequency.setValueAtTime(from, start)
    if (drop) wave.frequency.exponentialRampToValueAtTime(to * 1.35, start + drop)
    wave.frequency.exponentialRampToValueAtTime(to, start + duration)
    wave.connect(envelope(start, duration, level, attack))
    wave.start(start)
    wave.stop(start + duration)
  }

  function wash(from: number, to: number, duration: number, level: number, delay = 0, attack = 0.012) {
    const start = now + delay
    const source = context.createBufferSource()
    source.buffer = noise
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(from, start)
    filter.frequency.exponentialRampToValueAtTime(to, start + duration)
    source.connect(filter).connect(envelope(start, duration, level, attack))
    source.start(start, Math.random() * (noise.duration - duration))
    source.stop(start + duration)
  }

  // A fast pitch drop gives the initial weight. The second voice keeps the
  // impact audible on small speakers that can't reproduce the low fundamental.
  function thump(at: number, level: number) {
    tone(182, 46, 0.84, level, at, { drop: 0.064 })
    tone(275, 96, 0.51, level * 0.58, at + 0.009, { type: 'triangle', drop: 0.05 })
    wash(370, 64, 1.2, level * 3.4, at, 0.023)
  }

  // Short rising pitches break up the hiss as the water falls back.
  function droplets(at: number, level = 1) {
    for (let i = 0; i < 8; i++) {
      const pitch = 210 + Math.random() * 740
      const delay = at + (i + Math.random()) * 0.043
      tone(pitch, pitch * 1.8, 0.065 + Math.random() * 0.065, (0.1 - i * 0.008) * level, delay)
    }
  }

  const impact = delayMs / 1000
  switch (cue) {
    case 'click':
      wash(2800, 750, 0.09, 0.32, 0, 0.002)
      tone(610, 290, 0.085, 0.14)
      wash(1250, 520, 0.08, 0.23, 0.037, 0.002)
      break
    case 'place':
      // A soft swell at contact, then a few drops as the wake settles.
      wash(460, 1050, 0.38, 0.18, 0, 0.097)
      tone(105, 69, 0.49, 0.125, 0.08, { attack: 0.052 })
      wash(820, 320, 0.78, 0.55, 0.068, 0.075)
      wash(1800, 860, 0.82, 0.36, 0.105, 0.086)
      wash(990, 480, 0.76, 0.26, 0.27, 0.091)
      droplets(0.18, 0.43)
      break
    case 'ready':
      tone(98, 98, 1.3, 0.2, 0, { type: 'triangle', attack: 0.09 })
      tone(193, 196, 1.2, 0.18, 0.01, { attack: 0.065 })
      tone(291, 294, 1.2, 0.15, 0.13, { attack: 0.07 })
      tone(392, 390, 1.2, 0.1, 0.13, { attack: 0.09 })
      break
    case 'lock':
      tone(1024, 1000, 0.44, 0.16)
      tone(1024, 1000, 0.62, 0.06, 0.15)
      tone(1010, 995, 0.6, 0.026, 0.3)
      break
    case 'fire':
      wash(3600, 590, 0.13, 1.35, 0, 0.002)
      wash(1020, 130, 0.47, 1.65, 0.004)
      thump(0.005, 0.63)
      wash(550, 195, 0.68, 0.8, 0.12, 0.05)
      break
    case 'miss':
      tone(170, 84, 0.32, 0.23, impact, { drop: 0.055 })
      wash(660, 3400, 0.55, 1.22, impact)
      wash(4200, 460, 1.16, 0.76, impact + 0.11, 0.075)
      wash(1750, 200, 0.88, 0.55, impact + 0.32, 0.09)
      droplets(impact + 0.32)
      break
    case 'hit':
    case 'sunk':
      // Brittle attack, steel resonance, low rolling echo and scattered debris.
      wash(4100, 1150, 0.14, 1.65, impact, 0.002)
      wash(1420, 190, 0.64, 2.5, impact + 0.004, 0.008)
      thump(impact + 0.009, 1.1)
      tone(322, 283, 0.67, 0.2, impact + 0.014, { type: 'triangle' })
      tone(834, 776, 0.52, 0.12, impact + 0.018)
      tone(1388, 1307, 0.33, 0.077, impact + 0.026)
      wash(195, 72, 1.96, 3.4, impact + 0.09, 0.092)
      wash(730, 110, 1.17, 1.5, impact + 0.19, 0.048)
      wash(420, 90, 1.36, 1.2, impact + 0.34, 0.082)
      wash(138, 65, 1.38, 1.9, impact + 0.43, 0.113)
      for (const delay of [0.07, 0.13, 0.24, 0.39, 0.57]) {
        const crack = impact + delay + Math.random() * 0.04
        wash(1200 + Math.random() * 2600, 560, 0.18, 0.42, crack, 0.003)
        wash(570, 150, 0.34, 0.83, crack + 0.012)
      }
      if (cue === 'sunk') {
        thump(impact + FRACTURE_MS / 1000, 0.68)
        tone(211, 67, 1.64, 0.28, impact + 0.42, { type: 'triangle', attack: 0.11 })
        wash(930, 105, 1.92, 1.5, impact + 0.42, 0.08)
        wash(3300, 350, 1.65, 0.62, impact + 0.61, 0.17)
        droplets(impact + 0.9)
      }
      break
    case 'win':
    case 'lose': {
      const notes = cue === 'win' ? [262, 330, 392, 523] : [294, 220, 147, 110]
      if (cue === 'win') {
        wash(780, 3600, 1.12, 0.44, 0, 0.23)
        tone(1568, 1568, 1.28, 0.066, 0.61)
        tone(2093, 2093, 1.55, 0.043, 0.79)
      } else {
        wash(350, 90, 2.25, 1.16, 0, 0.31)
        tone(119, 49, 1.32, 0.3, 0.46, { drop: 0.13 })
      }
      notes.forEach((note, i) => {
        const start = 0.07 + i * 0.18
        tone(note / 2, note / 2, 1.45, 0.21, start, { type: 'triangle', attack: 0.045 })
        tone(note, note, 1.3, 0.21, start, { attack: 0.026 })
        tone(note * 1.5, note * 1.5, 1.4, 0.085, start, { attack: 0.05 })
      })
    }
  }
}
