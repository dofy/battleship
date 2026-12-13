import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { test } from 'vitest'

test('the standalone app has correctly sized home screen icons', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.display, 'standalone')
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((entry: { sizes: string }) => entry.sizes === size + 'x' + size)
    const png = readFileSync('public' + icon.src)
    assert.equal(png.readUInt32BE(16), size)
    assert.equal(png.readUInt32BE(20), size)
  }
})

test('offline fallback stays scoped to the app and skips private traffic', async () => {
  const origin = 'https://example.test'
  const listeners: Record<string, (event: unknown) => void> = {}
  runInNewContext(readFileSync('pwa/sw.js', 'utf8'), {
    RELEASE: 'test',
    PATHS: ['/', '/preferences.js'],
    URL,
    self: {
      location: { origin },
      addEventListener(name: string, listener: (event: unknown) => void) {
        listeners[name] = listener
      },
    },
    fetch: async () => {
      throw Error('offline')
    },
    caches: { match: async (path: string) => path },
  })
  function intercept(path: string, mode = 'navigate', method = 'GET') {
    let result: Promise<string> | undefined
    listeners.fetch({
      request: { url: new URL(path, origin).href, mode, method },
      respondWith(response: Promise<string>) {
        result = response
      },
    })
    return result
  }
  assert.equal(await intercept('/'), '/')
  assert.equal(await intercept('/preferences.js', 'cors'), '/preferences.js')
  assert.equal(await intercept('/room/ABC234'), '/')
  for (const path of [
    '/api/me',
    '/api/account',
    '/api/rooms',
    '/auth/login',
    '/auth/callback?code=test',
    '/?code=test',
    'https://other.test/',
  ]) {
    assert.equal(intercept(path), undefined)
    assert.equal(intercept(path, 'cors'), undefined)
  }
  assert.equal(intercept('/preferences.js', 'cors', 'POST'), undefined)
  assert.equal(intercept('/preferences.js?x=1', 'cors'), undefined)
})
