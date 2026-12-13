import { DurableObject } from 'cloudflare:workers'
import { checkBattleSocket } from './game-session.js'
import {
  createPlayerState,
  toSnapshot,
  resetForRematch,
  addComputerPlayer,
} from '../src/server/gameStore.ts'
import {
  createEmptyBoard,
  randomPlaceShips,
  validateBoard,
  processAttack,
  findSunkShip,
  checkAllSunk,
  SHIPS,
} from '../src/shared/shipUtils.ts'
import { chooseComputerTarget } from '../src/server/computerPlayer.ts'

const GRACE = 30000
const send = (ws, event, data) => {
  try {
    if (ws?.readyState === 1) ws.send(JSON.stringify({ event, data }))
  } catch {
    /* A close event reconciles the seat. */
  }
}
const fail = (ws, code, message) => send(ws, 'error', { code, message })
const nickname = (value) =>
  typeof value === 'string' ? value.trim().slice(0, 24) : ''
export class BattleRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.ctx = ctx
    this.env = env
    this.queue = Promise.resolve()
    this.sql = ctx.storage.sql
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, data TEXT NOT NULL)',
    )
  }
  serial(fn) {
    const result = this.queue.then(fn)
    this.queue = result.catch(() => {})
    return result
  }
  load() {
    const row = this.sql.exec('SELECT data FROM state WHERE id=1').toArray()[0]
    if (!row) return null
    const room = JSON.parse(row.data)
    room.rematchVotes = new Set(room.rematchVotes)
    return room
  }
  async save(room) {
    this.sql.exec(
      'INSERT OR REPLACE INTO state VALUES(1,?)',
      JSON.stringify({ ...room, rematchVotes: [...room.rematchVotes] }),
    )
    const deadlines = [
      room.placingDeadline,
      room.turnDeadline,
      ...room.players.map((p) => p?.disconnectDeadline),
      room.cleanupAt,
      room.pendingResult || room.closing ? Date.now() + 1000 : null,
      this.signedInSockets(room).length ? Date.now() + GRACE : null,
    ].filter(Number.isFinite)
    if (deadlines.length)
      await this.ctx.storage.setAlarm(Math.min(...deadlines))
    else await this.ctx.storage.deleteAlarm()
  }
  async initialize(info) {
    return this.serial(async () => {
      if (this.load()) return {}
      const room = {
        id: info.code,
        status: 'waiting',
        mode: info.mode,
        isPublic: info.public && info.mode === 'online',
        players: [createPlayerState('', info.nickname, info.player), null],
        subjects: { [info.player]: info.subject },
        currentTurn: info.player,
        winner: null,
        rematchVotes: new Set(),
        placingDeadline: null,
        placingTimer: null,
        turnDeadline: null,
        turnTimer: null,
        match: crypto.randomUUID(),
        cleanupAt: Date.now() + GRACE,
      }
      room.players[0].connected = false
      if (info.mode === 'computer') addComputerPlayer(room)
      await this.save(room)
      try {
        await this.env.DB.batch([
          this.env.DB.prepare('INSERT INTO rooms VALUES(?,?,0,?)').bind(
            info.code,
            info.nickname,
            Date.now(),
          ),
          this.env.DB.prepare('INSERT INTO seats VALUES(?,?)').bind(
            info.player,
            info.code,
          ),
        ])
      } catch (error) {
        this.sql.exec('DELETE FROM state')
        const active = await this.env.DB.prepare(
          'SELECT room FROM seats WHERE player=?',
        )
          .bind(info.player)
          .first()
        if (active) return { roomId: active.room }
        throw error
      }
      return { roomId: info.code }
    })
  }
  async fetch(req) {
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    const id = crypto.randomUUID(),
      player = req.headers.get('X-Player')
    server.serializeAttachment({
      id,
      player,
      subject: req.headers.get('X-Subject') || null,
      expires: Number(req.headers.get('X-Session-Expiry')),
      startedAt: Number(req.headers.get('X-Session-Started')),
    })
    this.ctx.acceptWebSocket(server, [id])
    if (!this.load()) {
      server.close(4004, 'Room no longer exists')
    }
    return new Response(null, { status: 101, webSocket: client })
  }
  ws(p) {
    return p?.socketId ? this.ctx.getWebSockets(p.socketId)[0] : null
  }
  signedInSockets(room) {
    return room.players.flatMap((p) => {
      const ws = p?.connected && this.ws(p)
      return ws?.readyState === 1 && ws.deserializeAttachment()?.subject ? [ws] : []
    })
  }
  checkSignedInSockets(room, except) {
    return Promise.all(this.signedInSockets(room).filter((socket) => socket !== except)
      .map((socket) => checkBattleSocket(this.env, socket)))
  }
  emit(room, event, data) {
    for (const p of room.players)
      if (p?.connected) send(this.ws(p), event, data)
  }
  snapshot(room) {
    for (const p of room.players)
      if (p?.connected)
        send(this.ws(p), 'room:update', { roomState: toSnapshot(room, p.id) })
  }
  nextTurn(room) {
    room.turnDeadline =
      room.status === 'playing' && room.players.every((p) => p?.connected)
        ? Date.now() +
          (room.players.find((p) => p?.id === room.currentTurn)?.isComputer
            ? 700
            : 12000)
        : null
  }
  async join(ws, room, data, peer) {
    const name = nickname(data.nickname)
    if (!name) return fail(ws, 'INVALID_NICKNAME', 'Enter a callsign first.')
    let p = room.players.find((p) => p?.id === peer.player)
    if (!p) {
      if (room.players[1]) return fail(ws, 'ROOM_FULL', 'This room is full.')
      const insert = await this.env.DB.prepare(
        'INSERT OR IGNORE INTO seats VALUES(?,?)',
      )
        .bind(peer.player, room.id)
        .run()
      if (!insert.meta.changes) {
        const active = await this.env.DB.prepare(
          'SELECT room FROM seats WHERE player=?',
        )
          .bind(peer.player)
          .first()
        if (active?.room !== room.id)
          return send(ws, 'error', {
            code: 'ACTIVE_ROOM',
            roomId: active?.room,
            message: 'You have another open battle.',
          })
      }
      p = createPlayerState(peer.id, name, peer.player)
      room.players[1] = p
      room.subjects[peer.player] = peer.subject
      room.status = 'placing'
      room.placingDeadline = Date.now() + 90000
    }
    const previous = this.ws(p)
    const resumed = !p.connected && p.disconnectDeadline
    p.nickname = name
    p.socketId = peer.id
    p.connected = true
    p.disconnectDeadline = null
    if (p.id === room.players[0].id) room.cleanupAt = null
    if (room.status === 'playing' && !room.turnDeadline) this.nextTurn(room)
    await this.save(room)
    await this.env.DB.prepare('UPDATE rooms SET public=?,host=? WHERE id=?')
      .bind(
        Number(
          room.isPublic &&
            room.status === 'waiting' &&
            room.players[0].connected,
        ),
        room.players[0].nickname,
        room.id,
      )
      .run()
    if (previous && previous !== ws)
      previous.close(4001, 'Opened in another window')
    if (resumed) this.emit(room, 'player:reconnected', { nickname: name })
    send(ws, 'room:joined', {
      roomState: toSnapshot(room, p.id),
      recovered: !!resumed,
    })
    this.snapshot(room)
  }
  async flushResult(room) {
    if (!room.pendingResult) return
    const statements = room.players
      .filter((p) => p && room.subjects[p.id])
      .map((p) =>
        this.env.DB.prepare('INSERT OR IGNORE INTO results VALUES(?,?,?)').bind(
          room.match,
          room.subjects[p.id],
          Number(room.winner === p.id),
        ),
      )
    if (statements.length) await this.env.DB.batch(statements)
    room.pendingResult = false
    await this.save(room)
  }
  async finish(room, player, reason) {
    const other = room.players.find((p) => p && p.id !== player.id)
    const playing = room.status === 'playing'
    if (playing && other) {
      room.status = 'finished'
      room.winner = other.id
      room.pendingResult = true
    }
    room.closing = true
    room.turnDeadline = null
    room.placingDeadline = null
    await this.save(room)
    if (other) {
      this.emit(room, 'player:disconnect', {
        nickname: player.nickname,
        temporary: false,
      })
      if (playing) {
        this.emit(room, 'game:result', {
          winner: other.nickname,
          winnerId: other.id,
          reason,
          roomClosed: true,
        })
        this.snapshot(room)
      } else
        this.emit(room, 'room:closed', {
          reason,
          message: player.nickname + ' left the room',
        })
    }
    await this.closeRoom(room)
  }
  async closeRoom(room) {
    await this.flushResult(room)
    await this.env.DB.prepare('DELETE FROM rooms WHERE id=?')
      .bind(room.id)
      .run()
    this.sql.exec('DELETE FROM state')
    await this.ctx.storage.deleteAlarm()
    for (const socket of this.ctx.getWebSockets())
      try {
        socket.close(1000, 'Battle ended')
      } catch {}
  }
  async attack(room, p, row, col, actionId, auto) {
    const opponent = room.players.find((v) => v && v.id !== p.id)
    p.attacks[row][col] = true
    const { hit } = processAttack(opponent.board, row, col)
    const result = {
      row,
      col,
      hit,
      actionId,
      attackerId: p.id,
      autoAttack: auto,
    }
    if (hit) {
      const sunkCells = findSunkShip(opponent.board, row, col)
      if (sunkCells) {
        const ship =
          SHIPS.find((s) => s.id === opponent.board[row][col].shipId) ||
          SHIPS.find((s) => s.size === sunkCells.length)
        Object.assign(result, {
          sunk: true,
          sunkCells,
          shipName: ship?.name,
          shipId: ship?.id,
        })
      }
    }
    if (checkAllSunk(opponent.board)) {
      room.status = 'finished'
      room.winner = p.id
      room.pendingResult = true
      Object.assign(result, { winner: p.nickname, winnerId: p.id })
    } else room.currentTurn = opponent.id
    this.nextTurn(room)
    await this.save(room)
    this.emit(room, 'game:result', result)
    this.snapshot(room)
    await this.flushResult(room)
  }
  webSocketMessage(ws, message) {
    return this.serial(async () => {
      if (typeof message !== 'string' || message.length > 32768) {
        ws.close(1009, 'Message too large')
        return
      }
      let frame
      try {
        frame = JSON.parse(message)
      } catch {
        return ws.close(1003, 'Invalid message')
      }
      if (!frame || typeof frame.event !== 'string') return
      const { event } = frame,
        data = frame.data || {},
        peer = ws.deserializeAttachment(),
        room = this.load()
      if (!room || room.closing)
        return fail(ws, 'ROOM_NOT_FOUND', 'This room no longer exists.')
      if (!(await checkBattleSocket(this.env, ws))) return
      await this.checkSignedInSockets(room, ws)
      if (event === 'room:join') return this.join(ws, room, data, peer)
      const p = room.players.find((p) => p?.socketId === peer.id && p.connected)
      if (!p) return
      if (event === 'room:leave') return this.finish(room, p, 'left')
      if (
        event === 'place:submit' &&
        room.status === 'placing' &&
        !p.placingReady
      ) {
        if (!validateBoard(data.board))
          return fail(ws, 'INVALID_BOARD', 'Fleet placement is invalid.')
        p.board = data.board
        p.placingReady = true
        if (room.players.every((p) => p?.placingReady)) {
          room.status = 'playing'
          room.placingDeadline = null
          this.nextTurn(room)
        }
      } else if (event === 'game:attack') {
        const { row, col } = data,
          ack = (ok, code, message) =>
            send(ws, 'ack', {
              id: frame.id,
              ok,
              code,
              message,
              actionId: data.actionId,
            })
        if (
          room.status !== 'playing' ||
          !room.players.every((p) => p?.connected)
        )
          return ack(false, 'GAME_UNAVAILABLE', 'Battle is paused.')
        if (room.currentTurn !== p.id)
          return ack(false, 'NOT_YOUR_TURN', 'Wait for your turn.')
        if (
          !Number.isInteger(row) ||
          !Number.isInteger(col) ||
          row < 0 ||
          col < 0 ||
          row >= 10 ||
          col >= 10 ||
          p.attacks[row][col]
        )
          return ack(false, 'INVALID_TARGET', 'Choose another sector.')
        await this.attack(
          room,
          p,
          row,
          col,
          String(data.actionId || '').slice(0, 80),
          false,
        )
        return ack(true)
      } else if (
        event === 'game:rematch' &&
        room.status === 'finished' &&
        room.players.every((p) => p?.connected)
      ) {
        await this.flushResult(room)
        room.rematchVotes.add(p.id)
        const cpu = room.players.find((p) => p?.isComputer)
        if (cpu) room.rematchVotes.add(cpu.id)
        this.emit(room, 'game:rematch_vote', {
          votes: room.rematchVotes.size,
          total: 2,
        })
        if (room.rematchVotes.size === 2) {
          resetForRematch(room)
          room.match = crypto.randomUUID()
          if (cpu) {
            cpu.board = randomPlaceShips(createEmptyBoard())
            cpu.placingReady = true
          }
        }
      } else return
      await this.save(room)
      this.snapshot(room)
    })
  }
  webSocketClose(ws) {
    return this.serial(async () => {
      const room = this.load(),
        peer = ws.deserializeAttachment()
      const p = room?.players.find(
        (p) => p?.socketId === peer.id && p.connected,
      )
      if (!p || room.closing) return
      p.connected = false
      p.disconnectDeadline = Date.now() + GRACE
      room.turnDeadline = null
      await this.save(room)
      if (room.status === 'waiting')
        await this.env.DB.prepare('UPDATE rooms SET public=0 WHERE id=?')
          .bind(room.id)
          .run()
      await this.checkSignedInSockets(room, ws)
      this.emit(room, 'player:disconnect', {
        nickname: p.nickname,
        temporary: true,
        disconnectDeadline: p.disconnectDeadline,
      })
      this.snapshot(room)
    })
  }
  webSocketError(ws) {
    return this.webSocketClose(ws)
  }
  alarm() {
    return this.serial(async () => {
      const room = this.load()
      if (!room) return
      if (room.closing || (room.cleanupAt && room.cleanupAt <= Date.now()))
        return this.closeRoom(room)
      const checked = await this.checkSignedInSockets(room)
      if (checked.includes(false)) return
      await this.flushResult(room)
      const departed = room.players.find(
        (p) => p?.disconnectDeadline && p.disconnectDeadline <= Date.now(),
      )
      if (departed) return this.finish(room, departed, 'disconnect')
      if (room.placingDeadline && room.placingDeadline <= Date.now()) {
        for (const p of room.players)
          if (p && !p.placingReady) {
            p.board = randomPlaceShips(createEmptyBoard())
            p.placingReady = true
            send(this.ws(p), 'place:timeout')
          }
        room.placingDeadline = null
        room.status = 'playing'
        this.nextTurn(room)
      } else if (room.turnDeadline && room.turnDeadline <= Date.now()) {
        const p = room.players.find((p) => p?.id === room.currentTurn),
          other = room.players.find((v) => v && v !== p)
        const targets = other.board.flatMap((line, row) =>
          line.flatMap((cell, col) => (cell.attacked ? [] : [{ row, col }])),
        )
        const target = p.isComputer
          ? chooseComputerTarget(other.board)
          : targets[Math.floor(Math.random() * targets.length)]
        if (target)
          return this.attack(
            room,
            p,
            target.row,
            target.col,
            'auto-' + Date.now(),
            true,
          )
      }
      await this.save(room)
      this.snapshot(room)
    })
  }
}
