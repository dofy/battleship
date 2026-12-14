import type { Coordinate, Direction } from '../shared/types'

export const FRACTURE_MS = 480
export const SINK_MS = 1720

// Break at the central grid seam so the hit markers remain legible on both halves.
export function fracturePoint({ row, col, direction, size }: Coordinate & { direction: Direction; size: number }) {
  const seam = Math.floor(size / 2)
  return {
    x: col + (direction === 'H' ? seam : 0.5),
    y: row + (direction === 'V' ? seam : 0.5),
    offset: seam,
  }
}
