import { expect, test } from 'vitest'
import { fracturePoint } from '../src/lib/impact'
import { SHIPS } from '../src/shared/shipUtils'

test('the second burst is on the same seam as the wreck in both orientations', () => {
  for (const { size } of SHIPS) {
    const origin = 10 - size
    const across = fracturePoint({ col: origin, row: 9, direction: 'H', size })
    const down = fracturePoint({ col: 9, row: origin, direction: 'V', size })
    expect(across.offset).toBeGreaterThan(0)
    expect(across.offset).toBeLessThan(size)
    expect(Number.isInteger(across.offset)).toBe(true)
    expect(across.x).toBe(origin + across.offset)
    expect(across.y).toBe(9.5)
    expect(down).toEqual({ x: across.y, y: across.x, offset: across.offset })
  }
})
