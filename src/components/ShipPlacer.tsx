import { shipLabel, tr } from '../lib/language'
import { useState, useEffect, useCallback, type CSSProperties } from 'react'
import { Anchor, Check, RotateCw, Shuffle, Timer, Trash2, Undo2 } from 'lucide-react'
import Board from './Board'
import { play } from '../lib/sound'
import type { BoardPreview } from './Board'
import { ShipArtwork } from './ShipArtwork'
import { createEmptyBoard, SHIPS } from '../shared/shipUtils'
import type { Direction, GameBoard } from '../shared/types'
import { Button } from './ui/button'

interface Placement {
  row: number
  col: number
  size: number
  dir: Direction
  shipId: string
}

interface ShipPlacerProps {
  placingDeadline: number | null
  onSubmit: (board: GameBoard) => void
  onRandom: () => GameBoard
}

function buildBoard(placements: Placement[]): GameBoard {
  const b = createEmptyBoard()
  for (const { row, col, size, dir, shipId } of placements) {
    for (let i = 0; i < size; i++) {
      const r = dir === 'H' ? row : row + i
      const c = dir === 'H' ? col + i : col
      b[r][c].hasShip = true
      b[r][c].isBow   = (i === 0)
      b[r][c].isStern = (i === size - 1)
      b[r][c].shipDir = dir
      b[r][c].shipId  = shipId
    }
  }
  return b
}

function PlacementCountdown({ deadline }: { deadline: number | null }) {
  const [secondsLeft, setSeconds] = useState(90)

  useEffect(() => {
    if (!deadline) return
    const tick = () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [deadline])

  const progress = deadline ? Math.max(0, secondsLeft / 90) : 1
  return (
    <div className="deployment-time" role="timer" aria-label={tr(`${secondsLeft} seconds to deploy`, `布阵剩余 ${secondsLeft} 秒`)}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-wide">
          <Anchor size={22} className="text-brass" aria-hidden="true" />
          {tr('Deploy fleet', '部署舰队')}
        </h1>
        <span className={`flex items-center gap-2 font-semibold ${secondsLeft <= 30 ? 'text-red-300' : 'text-brass'}`}>
          <Timer size={18} aria-hidden="true" />
          {secondsLeft}{tr('s', ' 秒')}
        </span>
      </div>
      <div className="h-1 overflow-hidden bg-slate-700">
        <div
          className={`h-full origin-left transition-transform duration-500 ${secondsLeft > 30 ? 'bg-brass' : 'bg-red-500'}`}
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
    </div>
  )
}

export default function ShipPlacer({ placingDeadline, onSubmit, onRandom }: ShipPlacerProps) {
  const [placements, setPlacements] = useState<Placement[]>([])
  const [board, setBoard]           = useState<GameBoard>(createEmptyBoard)
  const [fleetRevision, setFleetRevision] = useState(0)
  const [direction, setDirection]   = useState<Direction>('H')
  const [ready, setReady]           = useState(false)
  const [hoverCell, setHoverCell]   = useState<{ row: number; col: number } | null>(null)

  const isRandom = fleetRevision > 0
  const shipIdx = isRandom ? SHIPS.length : placements.length

  // Toggle direction with Space key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof Element && e.target.closest('button:not([role=gridcell])')) && !ready && shipIdx < SHIPS.length) {
        e.preventDefault()
        play('click')
        setDirection(d => d === 'H' ? 'V' : 'H')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, shipIdx])

  const canPlace = useCallback((b: GameBoard, row: number, col: number, size: number, dir: Direction): boolean => {
    for (let i = 0; i < size; i++) {
      const r = dir === 'H' ? row : row + i
      const c = dir === 'H' ? col + i : col
      if (r < 0 || r >= 10 || c < 0 || c >= 10) return false
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = r+dr, nc = c+dc
        if (nr>=0&&nr<10&&nc>=0&&nc<10&&b[nr][nc].hasShip) return false
      }
    }
    return true
  }, [])

  function getPreview(): BoardPreview | null {
    if (ready || shipIdx >= SHIPS.length || !hoverCell) return null
    const { size } = SHIPS[shipIdx]
    const cells: BoardPreview['cells'] = []
    let outOfBounds = false
    for (let i = 0; i < size; i++) {
      const r = direction === 'H' ? hoverCell.row : hoverCell.row + i
      const c = direction === 'H' ? hoverCell.col + i : hoverCell.col
      if (r < 0 || r >= 10 || c < 0 || c >= 10) { outOfBounds = true; continue }
      cells.push({ r, c, isBow: i === 0, shipDir: direction })
    }
    if (outOfBounds) return { cells, valid: false, shipId: SHIPS[shipIdx].id, size }
    const valid = canPlace(board, hoverCell.row, hoverCell.col, size, direction)
    return { cells, valid, shipId: SHIPS[shipIdx].id, size }
  }

  function handleCellClick(row: number, col: number): void {
    if (ready || shipIdx >= SHIPS.length) return
    const { id: shipId, size } = SHIPS[shipIdx]
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches
    if (coarsePointer && (hoverCell?.row !== row || hoverCell?.col !== col)) {
      setHoverCell({ row, col })
      return
    }
    if (!canPlace(board, row, col, size, direction)) return
    play('place')
    const newPlacements = [...placements, { row, col, size, dir: direction, shipId }]
    setPlacements(newPlacements)
    setBoard(buildBoard(newPlacements))
    setHoverCell(null)
  }

  const handleCellHover = useCallback((row: number, col: number) => {
    if (!window.matchMedia?.('(hover: hover)').matches) return
    setHoverCell({ row, col })
  }, [])

  const handleBoardLeave = useCallback(() => {
    if (window.matchMedia?.('(hover: hover)').matches) setHoverCell(null)
  }, [])

  function handleUndo(): void {
    if (isRandom) { handleClear(); return }
    if (placements.length === 0) return
    const newPlacements = placements.slice(0, -1)
    setPlacements(newPlacements)
    setBoard(buildBoard(newPlacements))
  }

  function handleClear(): void {
    setPlacements([])
    setBoard(createEmptyBoard())
    setFleetRevision(0)
    setHoverCell(null)
  }

  function handleRandom(): void {
    const randomBoard = onRandom()
    setFleetRevision(value => value + 1)
    play('place')
    setBoard(randomBoard)
    setPlacements([])
  }

  function handleSubmit(): void {
    setReady(true)
    onSubmit(board)
  }

  const allPlaced = shipIdx >= SHIPS.length
  const currentShip = !allPlaced ? SHIPS[shipIdx] : null
  const preview = getPreview()

  return (
    <section className="deployment">
      <PlacementCountdown deadline={placingDeadline} />
      <div className="placement-chart">
        <Board
          board={board}
          fleetRevision={fleetRevision}
          onCellClick={handleCellClick}
          onCellHover={!ready && !allPlaced ? handleCellHover : undefined}
          onBoardLeave={handleBoardLeave}
          preview={!ready && !allPlaced ? preview : null}
          interactive={!ready && !allPlaced}
        />
        <div className="placement-hint" role="status">
          {ready ? tr('Waiting for the other captain…', '已就位，等待对方部署…')
            : allPlaced ? tr('Fleet in position. Confirm when ready.', '舰队已全部就位，确认后进入战斗。')
            : preview && !preview.valid ? <span className="text-red-300">{tr('Stay in bounds and leave one square between ships.', '请勿越界，舰船之间至少留一格。')}</span>
            : <>
              <span className="pointer-coarse:hidden">{tr('Click to place a ship. Press Space to rotate.', '点击海域放置舰船，按空格键旋转。')}</span>
              <span className="hidden pointer-coarse:inline">{tr('Tap to preview. Tap the same square again to place.', '点一下预览，再点同一格放置舰船。')}</span>
            </>}
        </div>
      </div>

      <div className="manifest deck-panel">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">
            {currentShip ? shipLabel(currentShip.name) : tr('Fleet in position', '舰队已就位')}
            <span className="ml-2 text-sm text-brass">{shipIdx}/{SHIPS.length}</span>
          </h2>
          {!ready && currentShip && (
            <Button variant="outline" size="sm"
              aria-label={tr(`Direction: ${direction === 'H' ? 'horizontal' : 'vertical'}. Activate to rotate.`, `方向为${direction === 'H' ? '横向' : '纵向'}，点击旋转。`)}
              onClick={() => setDirection(d => d === 'H' ? 'V' : 'H')}
            >
              <RotateCw className={`size-4 transition-transform ${direction === 'V' ? 'rotate-90' : ''}`} aria-hidden="true" />
              {direction === 'H' ? tr('Horizontal', '横向') : tr('Vertical', '纵向')}
            </Button>
          )}
        </div>
        <div role="list" aria-label={tr('Fleet deployment order', '舰船部署顺序')} className="fleet-list">
          {SHIPS.map((ship, i) => (
            <div key={ship.id} role="listitem" aria-current={i === shipIdx ? 'step' : undefined} className="manifest-ship" title={shipLabel(ship.name)} data-placed={i < shipIdx}>
              <ShipArtwork shipId={ship.id} state={i === shipIdx ? 'preview' : 'afloat'} style={{ '--length': `${ship.size * 20}%` } as CSSProperties} />
              <span className="ship-name">{shipLabel(ship.name)}</span>
              <span className="ship-length" role="img" aria-label={tr(`${ship.size} squares`, `${ship.size} 格`)}>
                {Array.from({ length: ship.size }, (_, segment) => <i key={segment} />)}
              </span>
              {i < shipIdx && <Check size={16} className="text-teal-300" aria-label={tr('Placed', '已部署')} />}
            </div>
          ))}
        </div>
        {!ready ? (
          <>
            <div className="flex gap-2">
              <Button data-own-sound className="flex-1" variant={allPlaced ? 'secondary' : 'default'} onClick={handleRandom}>
                <Shuffle size={16} aria-hidden="true" />{tr('Random', '随机布阵')}
              </Button>
              {placements.length > 0 && (
                <Button variant="outline" className="flex-1" onClick={handleUndo}>
                  <Undo2 size={16} aria-hidden="true" />{tr('Undo', '撤销')}
                </Button>
              )}
              {(placements.length > 1 || isRandom) && (
                <Button variant="outline" onClick={handleClear} aria-label={tr('Clear all ships', '清空全部舰船')}>
                  <Trash2 size={16} aria-hidden="true" />
                  {isRandom && tr('Clear', '清空')}
                </Button>
              )}
            </div>
            {allPlaced && (
              <Button onClick={handleSubmit} size="lg" className="w-full tracking-widest">
                <Check size={18} aria-hidden="true" />{tr('Fleet ready', '准备就绪')}
              </Button>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center gap-2 py-2 text-teal-200">
            <Check size={18} aria-hidden="true" />{tr('Fleet ready', '准备就绪')}
          </div>
        )}
      </div>
    </section>
  )
}
