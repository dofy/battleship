import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { afterEach, test, vi } from 'vitest'

afterEach(() => vi.unstubAllGlobals())

test('automatic language follows the browser and ignores legacy appearance settings', () => {
  const root = { dataset: {}, lang: '' }
  const window = new EventTarget()
  const navigator = { language: 'zh-TW' }
  runInNewContext(readFileSync('public/preferences.js', 'utf8'), {
    document: Object.assign(new EventTarget(), { documentElement: root }),
    window, navigator, Event,
    localStorage: { getItem: (key: string) => key === 'yahaha.theme' ? 'light' : null },
  })
  assert.deepEqual(root.dataset, { language: 'auto' })
  assert.equal(root.lang, 'zh-CN')
  navigator.language = 'en-US'
  window.dispatchEvent(new Event('languagechange'))
  assert.equal(root.lang, 'en')
})

test('sound respects a saved mute and stays optional when the browser blocks audio', async () => {
  const storage = new Map([['battleship_sound', 'off']])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  })
  let starts = 0
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('AudioContext', class {
    constructor() {
      starts++
      throw Error('Audio blocked')
    }
  })
  const { bindGameAudio, play, soundEnabled, setSound } = await import('../src/lib/sound')
  const unbind = bindGameAudio()
  assert.equal(soundEnabled(), false)
  document.dispatchEvent(new Event('pointerdown'))
  assert.equal(starts, 0)
  setSound(true)
  assert.equal(starts, 1)
  assert.equal(storage.get('battleship_sound'), 'on')
  play('hit')
  assert.equal(starts, 1)
  setSound(false)
  assert.equal(storage.get('battleship_sound'), 'off')
  unbind()
})
