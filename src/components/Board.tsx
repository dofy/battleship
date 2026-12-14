import { tr } from '../lib/language'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Anchor, Crosshair } from 'lucide-react'
import type { BoardCell, Coordinate, Direction, GameBoard } from '../shared/types'
import { SHIPS } from '../shared/shipUtils'
import { CompassRose } from './Insignia'
import { BoardShip } from './ShipArtwork'
import HitEffect from './HitEffect'
import { FRACTURE_MS, fracturePoint } from '../lib/impact'
import type { ShipVisualState } from './ShipArtwork'

const COLS = ['A','B','C','D','E','F','G','H','I','J']

export interface AttackMarker extends Coordinate {
  result: 'hit' | 'miss' | null
  ts: number
  sunkShipId?: string
}

export interface PreviewCell {
  r: number
  c: number
  isBow: boolean
  shipDir: Direction
}

export interface BoardPreview {
  cells: PreviewCell[]
  valid: boolean
  shipId: string
  size: number
}

interface ShipVisual extends Coordinate {
  shipId: string
  size: number
  direction: Direction
  state: ShipVisualState
}

interface BoardProps {
  board: GameBoard
  fleetRevision?: number
  onCellClick?: (row: number, col: number) => void
  interactive?: boolean
  label?: string
  lastAttack?: AttackMarker | null
  onCellHover?: (row: number, col: number) => void
  onBoardLeave?: () => void
  preview?: BoardPreview | null
  sunkCells?: Set<string>
  selectedCell?: Coordinate | null
  pendingCell?: Coordinate | null
  enemy?: boolean
  headerAction?: ReactNode
}

function coordinateLabel(row: number, col: number): string {
  return `${COLS[col]}${row + 1}`
}

function Board({
  board, fleetRevision, onCellClick, interactive = false, label, lastAttack,
  onCellHover, onBoardLeave, preview, sunkCells, selectedCell, pendingCell, headerAction, enemy,
}: BoardProps) {
  const [aim, setAim] = useState<Coordinate | null>(null)
  const shell = useRef<HTMLDivElement>(null)
  const [focusCell, setFocusCell] = useState({ row: 0, col: 0 })
  const cellRefs = useRef(new Map<string, HTMLButtonElement>())

  useEffect(() => {
    if (!shell.current || lastAttack?.result !== 'hit' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const sunk = !!lastAttack.sunkShipId
    if (enemy && !sunk) return
    const delay = lastAttack.ts + (sunk ? FRACTURE_MS : 0) - performance.now()
    const shake = shell.current.animate(
      ['0', '-3px 1px', '3px -2px', '-2px', '1px', '0'].map(translate => ({ translate })),
      { duration: 320, delay },
    )
    return () => shake.cancel()
  }, [enemy, lastAttack])

  useEffect(() => {
    if (!interactive || !board[focusCell.row]?.[focusCell.col]?.attacked) return
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        if (!board[row][col].attacked) {
          setFocusCell({ row, col })
          return
        }
      }
    }
  }, [board, focusCell.col, focusCell.row, interactive])

  const previewMap = useMemo(() => preview
    ? new Map(preview.cells.map(cell => [`${cell.r},${cell.c}`, cell]))
    : null
  , [preview])

  const shipVisuals = useMemo(() => {
    const groups = new Map<string, Array<{ row: number; col: number; attacked: boolean }>>()
    board.forEach((row, rowIndex) => row.forEach((cell, colIndex) => {
      if (!cell.hasShip || !cell.shipId) return
      const cells = groups.get(cell.shipId) ?? []
      cells.push({ row: rowIndex, col: colIndex, attacked: cell.attacked })
      groups.set(cell.shipId, cells)
    }))

    const visuals: ShipVisual[] = []
    groups.forEach((cells, shipId) => {
      const definition = SHIPS.find(ship => ship.id === shipId)
      if (!definition || cells.length !== definition.size) return
      const horizontal = cells.every(cell => cell.row === cells[0].row)
      const vertical = cells.every(cell => cell.col === cells[0].col)
      if (!horizontal && !vertical) return
      const direction: Direction = horizontal ? 'H' : 'V'
      // Cells were collected in row-major order, so the first is the origin.
      const { row, col } = cells[0]
      const hits = cells.filter(cell => cell.attacked).length
      const state: ShipVisualState = hits === cells.length ? 'sunk' : hits > 0 ? 'damaged' : 'afloat'
      visuals.push({ row, col, shipId, size: cells.length, direction, state })
    })
    return visuals
  }, [board])

  function cellClass(cell: BoardCell, row: number, col: number): string {
    if (cell.attacked) {
      if (sunkCells?.has(`${row},${col}`)) return 'board-cell sunk'
      return cell.hasShip ? 'board-cell hit' : 'board-cell miss'
    }
    return 'board-cell'
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, row: number, col: number): void {
    const moves: Record<string, readonly [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    let nextRow = row
    let nextCol = col
    for (let step = 0; step < 10; step++) {
      nextRow = Math.max(0, Math.min(9, nextRow + move[0]))
      nextCol = Math.max(0, Math.min(9, nextCol + move[1]))
      const target = cellRefs.current.get(`${nextRow},${nextCol}`)
      if (target) {
        setFocusCell({ row: nextRow, col: nextCol })
        target.focus()
        return
      }
      if ((move[0] && (nextRow === 0 || nextRow === 9)) || (move[1] && (nextCol === 0 || nextCol === 9))) return
    }
  }

  // Keep the lock visible on touch devices even after focus moves to the toolbar.
  const cursor = enemy && interactive && aim && !board[aim.row][aim.col].attacked ? aim : null
  const sight = pendingCell ?? selectedCell ?? cursor
  const hit = lastAttack?.result === 'hit' ? lastAttack : null
  const sinking = hit?.sunkShipId ? shipVisuals.find(ship => ship.shipId === hit.sunkShipId && ship.state === 'sunk') : null
  const fracture = sinking && fracturePoint(sinking)

  return (
    <section className="board-section" data-enemy={enemy} data-active={interactive}>
      {label && (
        <div className="board-heading">
          {enemy ? <Crosshair size={20} aria-hidden="true" /> : <Anchor size={20} aria-hidden="true" />}
          <h2 className="min-w-0 flex-1 truncate">{label}</h2>
          {headerAction}
        </div>
      )}
      <div
        ref={shell}
        className="board-shell"
        onMouseLeave={() => {
          setAim(null)
          onBoardLeave?.()
        }}
      >
        <div className="column-labels" aria-hidden="true">
          <span className="chart-key">{sight ? coordinateLabel(sight.row, sight.col) : '✦'}</span>
          {COLS.map((col, i) => <div key={col} className="column-label" data-lit={sight?.col === i}>{col}</div>)}
        </div>
        <div role="grid" aria-label={label || tr('Battleship grid', '海战棋盘')}>
          {enemy && <div className="chart-rose" aria-hidden="true"><CompassRose /></div>}
          {/* The last placement switches all cells from buttons to divs.
              Keep already launched ships mounted when that happens. */}
          <div className="fleet-layer" aria-hidden="true" key={fleetRevision}>
            {shipVisuals.map(ship => (
              <BoardShip
                key={ship.shipId}
                {...ship}
                launch={fleetRevision !== undefined}
                sunkAt={ship === sinking ? hit?.ts : undefined}
              />
            ))}
          </div>
          {hit && (
            <HitEffect
              key={hit.ts}
              row={hit.row}
              col={hit.col}
              start={hit.ts}
              fractureX={fracture?.x}
              fractureY={fracture?.y}
            />
          )}
          {board.map((row, rowIndex) => (
            <div key={rowIndex} role="row" className="flex items-center">
              <div aria-hidden="true" className="row-label" data-lit={sight?.row === rowIndex}>
                {rowIndex + 1}
              </div>
              {row.map((cell, colIndex) => {
                const key = `${rowIndex},${colIndex}`
                const previewCell = previewMap?.get(key)
                const previewVisual = previewCell?.isBow && preview && preview.cells.length === preview.size
                const isTarget = lastAttack?.row === rowIndex && lastAttack?.col === colIndex && lastAttack.result
                const isSelected = selectedCell?.row === rowIndex && selectedCell?.col === colIndex
                const isPending = pendingCell?.row === rowIndex && pendingCell?.col === colIndex
                const isHighlighted = isSelected || isPending
                const tracking = sight?.row === rowIndex || sight?.col === colIndex
                const underCursor = !selectedCell && cursor?.row === rowIndex && cursor?.col === colIndex
                const className = previewCell
                  ? `board-cell preview ${preview?.valid ? 'valid' : 'invalid'}`
                  : cellClass(cell, rowIndex, colIndex) + (isTarget ? ' latest' : '')
                const cellLabel = `${coordinateLabel(rowIndex, colIndex)}, ${cell.attacked ? (cell.hasShip ? tr('hit', '命中') : tr('miss', '未命中')) : isPending ? tr('shot fired; awaiting result', '已开火，等待结果') : isSelected ? tr('target locked; activate again to fire', '已锁定，再次选择即可开火') : tr('not attacked', '尚未攻击')}`
                const content = (
                  <>
                    {previewVisual && (
                      <BoardShip
                        shipId={preview.shipId}
                        size={preview.size}
                        direction={previewCell.shipDir}
                        state={preview.valid ? 'preview' : 'invalid'}
                      />
                    )}
                    {!previewCell && cell.attacked && cell.hasShip && <span aria-hidden="true" className="impact" />}
                    {!previewCell && cell.attacked && !cell.hasShip && <span aria-hidden="true" className="splash" />}
                    {(isHighlighted || underCursor) && !cell.attacked && !previewCell && (
                      <Crosshair
                        aria-hidden="true"
                        className={`reticle ${isHighlighted ? 'target-lock-marker' : ''}`}
                        strokeWidth={2.75}
                      />
                    )}
                    {isTarget && lastAttack.result === 'miss' && (
                      <div key={`mfx-${lastAttack.ts}`} className="miss-ring" aria-hidden="true" />
                    )}
                  </>
                )

                if (interactive && !cell.attacked) {
                  return (
                    <button
                      ref={node => {
                        if (node) cellRefs.current.set(key, node)
                        else cellRefs.current.delete(key)
                      }}
                      key={colIndex}
                      type="button"
                      role="gridcell"
                      aria-label={cellLabel}
                      aria-selected={isHighlighted}
                      tabIndex={focusCell.row === rowIndex && focusCell.col === colIndex ? 0 : -1}
                      className={className}
                      data-tracking={tracking}
                      onFocus={event => {
                        setFocusCell({ row: rowIndex, col: colIndex })
                        if (event.currentTarget.matches(':focus-visible')) {
                          if (enemy) setAim({ row: rowIndex, col: colIndex })
                          onCellHover?.(rowIndex, colIndex)
                        }
                      }}
                      onBlur={() => { setAim(null); onBoardLeave?.() }}
                      onKeyDown={event => handleKeyDown(event, rowIndex, colIndex)}
                      onClick={() => onCellClick?.(rowIndex, colIndex)}
                      onPointerEnter={event => {
                        if (event.pointerType === 'mouse' && enemy) setAim({ row: rowIndex, col: colIndex })
                        onCellHover?.(rowIndex, colIndex)
                      }}
                    >
                      {content}
                    </button>
                  )
                }

                return (
                  <div
                    key={colIndex}
                    role="gridcell"
                    aria-label={cellLabel}
                    className={className}
                    onPointerEnter={() => setAim(null)}
                  >
                    {content}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default memo(Board)
