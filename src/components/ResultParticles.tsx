import { useEffect, useRef } from 'react'

const colors = ['#ffe795', '#ffb22b', '#fff4c4', '#de5733', '#e99820', '#69d9df']
const tau = Math.PI * 2

// Each salute expands rapidly and then loses speed as the sparks fall.
function salute(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, t: number, color: string) {
  if (t < 0 || t >= 1.6) return
  ctx.save()
  ctx.translate(x, y)
  ctx.globalCompositeOperation = 'lighter'
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  halo.addColorStop(0, color)
  halo.addColorStop(1, 'transparent')
  ctx.fillStyle = halo
  ctx.globalAlpha = .44 * Math.exp(-4 * t)
  ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius)
  const expansion = 1 - Math.exp(-3 * t)
  for (let i = 0; i < 78; i++) {
    const angle = i * 2.4 + x
    const size = radius * (.48 + i % 9 * .065)
    const dx = Math.cos(angle) * size
    const dy = Math.sin(angle) * size
    const fall = t * t * radius * .32
    ctx.globalAlpha = Math.max(0, 1 - t / (1 + i % 7 * .1))
    ctx.strokeStyle = i % 3 ? color : '#fffde3'
    ctx.lineWidth = i % 3 ? 1.7 : 1
    ctx.beginPath()
    ctx.moveTo(dx * expansion, dy * expansion + fall)
    const trail = Math.max(0, expansion - .21 * Math.exp(-1.8 * t))
    ctx.lineTo(dx * trail, dy * trail + fall * .9)
    ctx.stroke()
  }
  ctx.restore()
}

function createParticle() {
  return {
    x: Math.random(), y: Math.random(), spin: Math.random() * tau,
    speed: .68 + Math.random() * .64, size: 3 + Math.random() * 6,
  }
}

type Particle = ReturnType<typeof createParticle>

function celebrate(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, pieces: Particle[]) {
  const radius = Math.min(w * .19, h * .23, 235)
  salute(ctx, .18 * w, .26 * h, radius, t - .14, '#ffd278')
  salute(ctx, .82 * w, .21 * h, radius, t - .52, '#ffe1a8')
  salute(ctx, .27 * w, .11 * h, radius * .68, t - 1.46, '#84daef')
  salute(ctx, .9 * w, .39 * h, radius * .78, t - 2.18, '#ffc467')
  salute(ctx, .11 * w, .44 * h, radius * .72, t - 2.63, '#ffba69')

  for (const [i, p] of pieces.entries()) {
    const fromSide = i % 3 === 0
    const age = t - p.y * (fromSide ? .39 : 2.1)
    if (age < 0) continue
    const drift = Math.sin(age * 3 + p.spin) * 24
    const x = fromSide
      ? (i % 2 ? w : 0) + (i % 2 ? -1 : 1) * w * p.x * .56 * (1 - Math.exp(-2 * age))
      : p.x * w
    const y = fromSide
      ? h * (.86 - p.speed * 1.35 * age + .6 * age ** 2)
      : h * (-.04 + age * .35 * p.speed)
    if (y < -15 || y > h + 15) continue
    const shine = Math.cos(p.spin + age * p.speed * 8)
    ctx.save()
    ctx.translate(x + drift, y)
    ctx.rotate(p.spin + age * p.speed * 3)
    ctx.globalAlpha = .85 + shine * .15
    ctx.fillStyle = shine > .88 ? '#fff7c9' : colors[i % colors.length]
    const size = Math.min(1, Math.min(w, h) / 540) * p.size
    const length = size * (i % 10 ? 1.7 : 3)
    ctx.fillRect(-size / 2, -length / 2, size * (.15 + .85 * Math.abs(shine)), length)
    ctx.restore()
  }
}

function squall(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, pieces: Particle[]) {
  ctx.lineWidth = 1
  for (const [i, p] of pieces.entries()) {
    if (i % 3) {
      const x = ((p.x + 3 - t * .22 * p.speed) % 1) * (w + 16)
      const y = ((p.y + t * 1.24 * p.speed) % 1) * (h + 80) - 60
      ctx.strokeStyle = 'rgba(188, 219, 243, .16)'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - p.size, y + p.size * 4)
      ctx.stroke()
    } else {
      const x = (w * p.x + w - t * 28) % w + Math.sin(p.spin + 3 * t) * 13
      const y = h * (1.04 - (p.y + t * .2 * p.speed) % 1)
      ctx.fillStyle = i % 2 ? '#ff6c39' : '#ffbd7a'
      ctx.globalAlpha = Math.max(0, y / h) * (.61 + .32 * Math.sin(p.spin + 5 * t))
      ctx.fillRect(x, y, p.size * .35, p.size * .6)
      ctx.globalAlpha = 1
    }
  }
}

export default function ResultParticles({ win }: { win: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const surface = canvas.current
    if (!surface) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduced.matches) return
    const ctx = surface.getContext('2d')
    if (!ctx) return
    const pieces = Array.from({ length: window.innerWidth < 600 ? 145 : 320 }, createParticle)
    const start = performance.now()
    const draw = win ? celebrate : squall
    let frame: number
    const paint = (now: number) => {
      const t = Math.max(0, (now - start) / 1000)
      const w = surface.clientWidth
      const h = surface.clientHeight
      if (w !== surface.width || h !== surface.height) {
        surface.width = w
        surface.height = h
      }
      ctx.clearRect(0, 0, w, h)
      if (t >= 7 || reduced.matches) return
      draw(ctx, w, h, t, pieces)
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [win])

  return <canvas ref={canvas} className="result-particles" aria-hidden="true" />
}
