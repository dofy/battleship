import { useEffect, useRef, useState } from 'react'
import { FRACTURE_MS, SINK_MS } from '../lib/impact'
import type { Coordinate } from '../shared/types'

interface HitEffectProps extends Coordinate {
  start: number
  fractureX?: number
  fractureY?: number
}

const tau = 2 * Math.PI
const fire = ['#ffed86', '#ffb02e', '#fe4b08', '#c31c00aa', '#a8230000']
const smoke = ['#1a1719', '#302a2b', '#494042e0', '#6d62678c', '#82767900']
const flash = ['#fffde8', '#fff599', '#ffb433ad', '#ff850347', '#ff790000']

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, colors: string[]) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color))
  ctx.fillStyle = gradient
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

// Use absolute time and fixed directions to keep the trajectories independent
// of the frame rate. Positions and velocities are measured in board squares.
function burst(ctx: CanvasRenderingContext2D, x: number, y: number, seconds: number, breakup: boolean) {
  if (seconds < 0 || seconds > 1.24) return
  ctx.save()
  ctx.translate(x, y)
  const t = seconds
  const spread = 1 - Math.exp(-5 * t)
  const size = breakup ? 1.14 : 1

  // Pressure front and a second, slower ring of foam.
  for (let i = 0; i < 2; i++) {
    const progress = t / (i ? 0.97 : 0.52)
    if (progress >= 1) continue
    ctx.globalAlpha = (1 - progress) ** 2
    ctx.lineWidth = i ? 0.036 : 0.06
    ctx.strokeStyle = i ? '#cffdff' : '#ffe6ab'
    ctx.beginPath()
    ctx.arc(0, 0, (0.26 + (i ? 1.35 : 2.4) * spread) * size, 0, tau)
    ctx.stroke()
  }

  // Smoke drifts clear of the fracture before the wreck settles.
  ctx.globalAlpha = Math.min(1, t * 6) * Math.max(0, 1 - t / (breakup ? 0.94 : 1.19))
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4
    const r = (0.12 + (i % 5) * 0.105) * spread * size
    glow(ctx, Math.cos(angle) * r - t * 0.42, Math.sin(angle) * r - t * (breakup ? 1.25 : .73),
      0.18 + (i % 3) * 0.08 + t * 0.48, smoke)
  }

  const burn = breakup ? .38 : .55
  if (t < burn) {
    ctx.globalAlpha = Math.min(1, (burn - t) * 4)
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4
      const r = (0.36 + (i % 4) * 0.18) * spread * size
      glow(ctx, Math.cos(angle) * r, Math.sin(angle) * r - t * 0.33,
        (0.37 + (i % 3) * 0.1) * size * (1 - t), fire)
    }
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = (1 - t / burn) ** 2
    glow(ctx, 0, 0, (0.75 + spread * 1.5) * size, flash)
    ctx.globalCompositeOperation = 'source-over'
  }

  for (let i = 0; i < 46; i++) {
    const age = t - (i % 7) * 0.012
    const life = 0.28 + (i % 11) * 0.057
    if (age <= 0 || age >= life) continue
    const angle = i * 2.4 + x * y
    const speed = (0.85 + (i % 9) * 0.17) * size
    const distance = speed * (1 - Math.exp(-4.6 * age))
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    const px = dx * distance
    const py = dy * distance + 1.35 * age ** 2
    const heat = 1 - age / life
    ctx.globalAlpha = Math.min(1, heat * 2.1)
    if (i % 5 === 0) {
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(angle + age * 11)
      ctx.fillStyle = '#231f20'
      ctx.fillRect(-0.09, -0.05, 0.18, 0.1)
      ctx.fillStyle = '#ff962b'
      ctx.fillRect(-0.09, -0.05, 0.18, 0.025)
      ctx.restore()
    } else {
      const length = heat ** 2 * 0.47
      ctx.lineWidth = 0.015 + heat * 0.026
      ctx.strokeStyle = heat > 0.65 ? '#fff7af' : '#ff8a23'
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px - dx * length, py - dy * length)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function backwash(ctx: CanvasRenderingContext2D, x: number, y: number, seconds: number) {
  const t = (seconds - .32) / .92
  if (t <= 0 || t >= 1) return
  const swell = Math.sin(Math.PI * t)
  ctx.globalAlpha = swell * .36
  glow(ctx, x, y, .86, ['#0d5362', '#0e6074', '#5baebb', '#b5f9ff88', '#98ecfc00'])
  for (let i = 0; i < 50; i++) {
    const r = .15 + (i % 9) * .065 + t * .73
    const angle = i * 2.4 + t * .75
    ctx.globalAlpha = swell * (i % 3 === 0 ? .88 : .45)
    ctx.strokeStyle = '#c2f5ff'
    ctx.lineWidth = .013 + (i % 4) * .006
    ctx.beginPath()
    ctx.arc(x, y, r, angle, angle + .035 + (i % 5) * .03)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

export default function HitEffect({ row, col, start, fractureX, fractureY }: HitEffectProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const surface = canvas.current
    if (!surface) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDone(true)
      return
    }
    const ctx = surface.getContext('2d')
    if (!ctx) return
    const duration = fractureX === undefined ? 1240 : SINK_MS
    let frame: number
    const paint = (now: number) => {
      const elapsed = now - start
      if (elapsed >= duration) {
        setDone(true)
        return
      }
      if (elapsed >= 0 && surface.offsetWidth) {
        ctx.clearRect(0, 0, 10, 10)
        burst(ctx, col + 0.5, row + 0.5, elapsed / 1000, false)
        if (fractureX !== undefined && fractureY !== undefined) {
          const sinceBreak = (elapsed - FRACTURE_MS) / 1000
          burst(ctx, fractureX, fractureY, sinceBreak, true)
          backwash(ctx, fractureX, fractureY, sinceBreak)
        }
      }
      frame = requestAnimationFrame(paint)
    }
    ctx.setTransform(surface.width / 10, 0, 0, surface.height / 10, 0, 0)
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [row, col, start, fractureX, fractureY])

  return done ? null : <canvas ref={canvas} className="impact-canvas" width="900" height="900" aria-hidden="true" />
}
