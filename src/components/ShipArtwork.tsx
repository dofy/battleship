import { memo, useEffect, useRef, type CSSProperties } from 'react'
import { FRACTURE_MS, fracturePoint, SINK_MS } from '../lib/impact'
import type { Direction } from '../shared/types'
import '../styles/ships.css'

export type ShipVisualState = 'afloat' | 'damaged' | 'sunk' | 'preview' | 'invalid'

interface ShipArtworkProps {
  shipId: string
  state?: ShipVisualState
  style?: CSSProperties
}

// Crop the five rows in the atlas's original coordinate space. The viewBox
// keeps each miniature sharp at any board size with one shared image request.
const frames: Record<string, string> = {
  carrier: '30 0 1492 279',
  battleship: '94 282 1348 231',
  cruiser: '185 514 1168 178',
  destroyer: '230 702 1071 150',
  submarine: '412 857 687 148',
}

export const ShipArtwork = memo(function ShipArtwork({ shipId, state = 'afloat', style }: ShipArtworkProps) {
  if (!frames[shipId]) return null
  return (
    <svg aria-hidden="true" viewBox={frames[shipId]} preserveAspectRatio="none" className="ship-art" data-state={state} style={style}>
      <image href="/art/fleet.webp" width="1536" height="1024" />
    </svg>
  )
})

interface BoardShipProps {
  shipId: string
  size: number
  direction: Direction
  state?: ShipVisualState
  row?: number
  col?: number
  launch?: boolean
  sunkAt?: number
}

function Wreck({ shipId, seam, sunkAt }: { shipId: string; seam: number; sunkAt?: number }) {
  const wreck = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!wreck.current || sunkAt === undefined || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const delay = sunkAt - performance.now()
    const timing = { duration: SINK_MS, delay, fill: 'backwards' as const }
    const split = FRACTURE_MS / SINK_MS
    const animations = Array.from(wreck.current.children).flatMap((half, index) => {
      const side = index === 0 ? -1 : 1
      const drift = half.animate([
        { offset: 0, transform: 'none', filter: 'none', opacity: 1 },
        { offset: split - .065, transform: 'none', filter: 'none', opacity: 1 },
        { offset: split, transform: 'scaleX(.98)', filter: 'sepia(.8) brightness(1.65)', opacity: 1 },
        { offset: .46, transform: `rotate(-7deg) translateY(${side * .06}em) scale(.83, .96)`, filter: 'sepia(.55) brightness(.92)', opacity: 1 },
        { offset: .68, transform: 'rotate(-3deg) scale(.89, .95)', filter: 'grayscale(.25) brightness(.77)', opacity: .95 },
        // The end pose comes from CSS, including when a match is resumed.
      ], timing)
      const glow = half.querySelector('.breach')!.animate([
        { opacity: 0, offset: split - .12 }, { opacity: 1, offset: split },
        { opacity: 1, offset: .73 }, { opacity: 0, offset: .98 },
      ], timing)
      return [drift, glow]
    })
    return () => animations.forEach(animation => animation.cancel())
  }, [sunkAt])

  return (
    <span ref={wreck} className="wreck" style={{ '--seam': seam + 'em' } as CSSProperties}>
      {['stern', 'bow'].map(end => (
        <span key={end} className="hull-half">
          <ShipArtwork shipId={shipId} />
          <span className="breach" />
        </span>
      ))}
    </span>
  )
}

// Paint in hull coordinates so the foam follows both the length and heading.
function WaterEntry() {
  return (
    <svg className="water-entry" viewBox="0 0 200 50" preserveAspectRatio="none" fill="none" strokeLinecap="round">
      <g className="wake">
        <ellipse cx="100" cy="25" rx="101" ry="23" stroke="#c1f4ff" strokeWidth="1.1" />
        <ellipse cx="100" cy="25" rx="98" ry="20" stroke="#8fe6fa" strokeDasharray="38 8 16 5 2 6" />
      </g>
      <g className="foam">
        <path fill="#9fedea" d="M-6 24Q-1 4 29 7L23 3L47 5L53 0L67 3L86 -3L82 2L107 0L129 4L151 1L147 7Q186 6 206 25Q179 47 157 43L165 48L131 46L118 52L110 47L75 50L67 55L50 48L31 50L36 46Q-2 44 -6 24" />
        <path stroke="white" strokeWidth="3" strokeDasharray="8 2 1 4 12 6 3 4" d="M-3 21Q15 2 73 4T196 21M6 36Q70 58 154 43T199 22" />
      </g>
      <g className="spray" stroke="#e6ffff" strokeWidth="2.3" strokeDasharray=".1 5 .1 9 .1 3 .1 12">
        <path d="M-5 23Q22 6 44 9T98 2T154 10T206 24M-2 29Q35 49 76 43T130 48T205 26" />
        <path strokeWidth="1.4" d="M-7 20Q27 -7 73 2T133 0T207 23M-3 31Q12 55 66 49T146 50T205 28" />
      </g>
    </svg>
  )
}

export const BoardShip = memo(function BoardShip({
  shipId, size, direction, state = 'afloat', row = 0, col = 0, launch, sunkAt,
}: BoardShipProps) {
  return (
    <span
      className="vessel"
      aria-hidden="true"
      data-ship={shipId}
      data-state={state}
      data-direction={direction}
      style={{ width: size + 'em', top: row + 'em', left: col + 'em' }}
    >
      {launch && <WaterEntry />}
      {state === 'sunk'
        ? <Wreck shipId={shipId} seam={fracturePoint({ row, col, size, direction }).offset} sunkAt={sunkAt} />
        : <ShipArtwork shipId={shipId} state={state} />}
    </span>
  )
})
