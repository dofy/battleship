import { afterEach, expect, it, vi } from 'vitest'
import { serverMessage, shipLabel, tr } from '../src/lib/language'
import { SHIPS } from '../src/shared/shipUtils'

afterEach(() => vi.unstubAllGlobals())

it('switches labels and events without changing player or ship identities', () => {
  const documentElement = { lang: 'zh-CN' }
  vi.stubGlobal('document', { documentElement })
  expect(SHIPS.map((ship) => shipLabel(ship.name))).toEqual([
    '航空母舰',
    '战列舰',
    '巡洋舰',
    '驱逐舰',
    '潜艇',
  ])
  expect(serverMessage('Ada left the room')).toBe('Ada 已离开房间。')
  expect(serverMessage('This room is full.')).toBe('房间已满。')
  expect(serverMessage('This room is full')).toBe('房间已满。')
  expect(serverMessage('Unknown response')).toBe('Unknown response')
  expect(tr('English', '中文')).toBe('中文')
  documentElement.lang = 'en'
  expect(shipLabel(SHIPS[0].name)).toBe('Carrier')
  expect(serverMessage('This room is full.')).toBe('This room is full.')
  expect(tr('English', '中文')).toBe('English')
})
