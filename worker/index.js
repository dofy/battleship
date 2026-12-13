import { identity, json, accountRoute } from './account.js'
import { sessionTTL } from './game-session.js'
import { generateRoomId } from '../src/shared/shipUtils.ts'
export { BattleRoom } from './room.js'
const roomStub = (ctx, code) => ctx.exports.BattleRoom.getByName(code)
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url),
      path = url.pathname
    if (path === '/healthz') return json({ status: 'ok', platform: 'workers' })
    if (path === '/socket.io' || path.startsWith('/socket.io/')) {
      return json({ message: 'Reload Battleship to use the new game server.' }, 410)
    }
    if (path.startsWith('/auth/')) return accountRoute(req, env, path)
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req)
    const socket = path.match(/^\/api\/rooms\/([A-Z2-9]{6})\/ws$/)
    if (
      (req.method !== 'GET' || socket) &&
      req.headers.get('Origin') !== url.origin
    )
      return json({}, 403)
    if (path === '/api/rooms' && req.method === 'GET') {
      const rows = await env.DB.prepare(
        'SELECT id,host AS hostNickname FROM rooms WHERE public=1 ORDER BY created DESC LIMIT 50',
      ).all()
      return json({ rooms: rows.results })
    }
    let user
    try {
      user = await identity(req, env)
    } catch {
      return json({ message: 'Unable to verify your account. Try again.' }, 503)
    }
    if (path === '/api/me' && req.method === 'GET') {
      const stats = user.account
        ? await env.DB.prepare(
            'SELECT COALESCE(SUM(won),0) wins,COUNT(*)-COALESCE(SUM(won),0) losses FROM results WHERE subject=?',
          )
            .bind(user.account.subject)
            .first()
        : null
      const res = json({
        player: user.player,
        name: user.account?.name || null,
        stats,
      })
      if (user.cookie) res.headers.set('Set-Cookie', user.cookie)
      if (user.clearSession) res.headers.append('Set-Cookie', user.clearSession)
      return res
    }
    if (user.cookie)
      return json(
        { message: 'Please reload to enable your player session.' },
        401,
      )
    if (path === '/api/rooms' && req.method === 'POST') {
      if (
        !(
          await env.CREATE_LIMIT.limit({
            key: req.headers.get('CF-Connecting-IP') || 'local',
          })
        ).success
      )
        return json(
          { message: 'Please wait before starting another battle.' },
          429,
        )
      if (
        !req.headers.get('Content-Type')?.startsWith('application/json') ||
        Number(req.headers.get('Content-Length') || Infinity) > 1024
      )
        return json({}, 400)
      const data = await req.json().catch(() => null)
      const nickname =
        typeof data?.nickname === 'string'
          ? data.nickname.trim().slice(0, 24)
          : ''
      if (!nickname) return json({ message: 'Enter a callsign first.' }, 400)
      const active = await env.DB.prepare(
        'SELECT room FROM seats WHERE player=?',
      )
        .bind(user.player)
        .first()
      if (active) return json({ roomId: active.room })
      for (let n = 0; n < 4; n++) {
        const code = generateRoomId()
        const res = await roomStub(ctx, code).initialize({
          code,
          player: user.player,
          subject: user.account?.subject || null,
          nickname,
          mode: data.mode === 'computer' ? 'computer' : 'online',
          public: data.isPublic === true,
        })
        if (res.roomId) return json(res)
      }
      return json({ message: 'Room temporarily unavailable. Try again.' }, 503)
    }
    if (socket && req.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const code = socket[1]
      return roomStub(ctx, code).fetch(
        new Request('https://room.internal/ws', {
          headers: {
            Upgrade: 'websocket',
            'X-Player': user.player,
            'X-Subject': user.account?.subject || '',
            'X-Session-Expiry': user.account?.expires ?? '',
            'X-Session-Started': user.account ? user.account.expires - sessionTTL * 1000 : '',
            'X-Room': code,
          },
        }),
      )
    }
    return json({}, 404)
  },
}
