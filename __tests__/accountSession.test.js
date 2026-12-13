import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { digest, identity } from '../worker/account.js'
import { checkBattleSocket, sessionTTL } from '../worker/game-session.js'

test('revoked game sessions are removed and remain invalid after unban', async () => {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(readFileSync(new URL('../migrations/0001_cloud.sql', import.meta.url), 'utf8'))
    const startedAt = Date.now() - 1000
    const key = await digest('local-test-session')
    db.prepare('INSERT INTO sessions VALUES (?,?,?,?)')
      .run(key, 'subject', 'Captain', startedAt + sessionTTL * 1000)
    let blocked = false, unavailable = false
    const env = {
      DB: {
        prepare(sql) {
          const statement = db.prepare(sql)
          return {
            bind(...values) {
              return { first: () => statement.get(...values), run: () => statement.run(...values) }
            },
          }
        },
      },
      ACCOUNTS: {
        fetch(url, init) {
          expect(new URL(url).pathname).toBe('/session')
          expect(JSON.parse(String(init.body))).toEqual({ subject: 'subject', startedAt })
          return new Response(null, { status: unavailable ? 503 : blocked ? 403 : 204 })
        },
      },
    }
    const req = new Request('https://battleship.yahaha.net/api/me', {
      headers: { Cookie: '__Host-battle-session=local-test-session' },
    })
    expect((await identity(req, env)).account?.name).toBe('Captain')
    unavailable = true
    await expect(identity(req, env)).rejects.toThrow('Account session check unavailable')
    unavailable = false
    blocked = true
    const invalid = await identity(req, env)
    expect(invalid.account).toBe(null)
    expect(invalid.clearSession).toContain('Max-Age=0')
    blocked = false
    expect((await identity(req, env)).account).toBe(null)
    expect(db.prepare('SELECT count(*) AS n FROM sessions').get()?.n).toBe(0)
  } finally {
    db.close()
  }
})

test('connected players lose a revoked socket while guests need no account check', async () => {
  let status = 204, checks = 0, closed = 0
  const env = {
    ACCOUNTS: { fetch: () => { checks++; return new Response(null, { status }) } },
  }
  const socket = {
    readyState: 1,
    deserializeAttachment: () => ({ subject: 'subject' }),
    close(code) { closed = code },
  }
  await expect(checkBattleSocket(env, socket)).resolves.toBe(true)
  status = 403
  await expect(checkBattleSocket(env, socket)).resolves.toBe(false)
  expect(closed).toBe(4003)
  status = 503
  await expect(checkBattleSocket(env, socket)).resolves.toBe(false)
  expect(closed).toBe(1013)
  await expect(checkBattleSocket(env, { ...socket, deserializeAttachment: () => ({}) })).resolves.toBe(true)
  expect(checks).toBe(3)
})
