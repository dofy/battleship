import type { AttackAcknowledgement } from '../shared/socketTypes'

type Handler = (...args: never[]) => void
interface Command {
  roomId?: unknown
  nickname?: unknown
  [key: string]: unknown
}
type Reply = (error: Error | null, result?: AttackAcknowledgement) => void

export class CloudSocket {
  connected = true
  private listeners = new Map<string, Set<Handler>>()
  private socket: WebSocket | null = null
  private room = ''
  private join: Command = {}
  private retry: ReturnType<typeof setTimeout> | null = null
  private replies = new Map<string, Reply>()

  on(event: string, handler: Handler) {
    const list = this.listeners.get(event) ?? new Set<Handler>()
    list.add(handler)
    this.listeners.set(event, list)
  }
  off(event: string, handler: Handler) {
    this.listeners.get(event)?.delete(handler)
  }
  private notify(event: string, value?: unknown) {
    for (const handler of this.listeners.get(event) ?? [])
      (handler as (value?: unknown) => void)(value)
  }
  private send(event: string, data: Command, id?: string) {
    if (this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(JSON.stringify({ event, data, id }))
  }
  private connect(code: string) {
    if (this.retry) clearTimeout(this.retry)
    this.retry = null
    this.room = code
    this.socket?.close()
    const url = new URL('/api/rooms/' + code + '/ws', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(url)
    this.socket = ws
    ws.onopen = () => {
      if (this.socket !== ws) return
      this.connected = true
      this.send('room:join', this.join)
    }
    ws.onmessage = ({ data }) => {
      if (this.socket !== ws) return
      const frame = JSON.parse(data)
      if (frame.event === 'ack') {
        this.replies.get(frame.data.id)?.(null, frame.data)
      } else {
        this.notify(frame.event, frame.data)
      }
    }
    ws.onclose = ({ code: status }) => {
      if (this.socket !== ws) return
      this.socket = null
      if (status === 4003) {
        this.room = ''
        this.connected = false
        this.notify('room:closed', { message: 'Account session ended. Please sign in again.' })
        return
      }
      if (status === 4004) {
        this.notify('error', {
          code: 'ROOM_NOT_FOUND',
          message: 'This room no longer exists.',
        })
        return
      }
      if (status === 4001) {
        this.notify('room:closed', {
          message: 'This battle is open in another window.',
        })
        return
      }
      if (!this.room || status === 1000) return
      this.connected = false
      this.notify('disconnect')
      this.retry = setTimeout(
        () => {
          if (this.room === code) this.connect(code)
        },
        1000 + Math.random() * 500,
      )
    }
    ws.onerror = () => this.notify('connect_error')
  }
  emit(event: string, data: Command = {}) {
    if (event === 'room:list' || event === 'room:create') {
      const create = event === 'room:create'
      void fetch(
        '/api/rooms',
        create
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(data),
            }
          : { cache: 'no-store' },
      )
        .then(async (res) => {
          const body = await res.json()
          if (!res.ok)
            throw Error(body.message || 'Unable to contact the lobby.')
          this.notify(create ? 'room:created' : 'room:list_result', body)
        })
        .catch((error) => this.notify('error', { message: error.message }))
    } else if (event === 'room:join') {
      this.join = data
      const code = String(data.roomId).toUpperCase()
      if (!/^[A-Z2-9]{6}$/.test(code)) {
        this.notify('error', {
          code: 'ROOM_NOT_FOUND',
          message: 'Invalid room code.',
        })
        return
      }
      if (
        this.room === code &&
        this.socket &&
        this.socket.readyState <= WebSocket.OPEN
      ) {
        this.send(event, data)
        return
      }
      this.connect(code)
    } else {
      this.send(event, data)
      if (event === 'room:leave') {
        if (this.retry) clearTimeout(this.retry)
        this.room = ''
        this.socket?.close(1000)
        this.socket = null
        this.connected = true
      }
    }
  }
  timeout(milliseconds: number) {
    return {
      emit: (event: string, data: Command, callback: Reply) => {
        const id = crypto.randomUUID()
        const timer = setTimeout(() => {
          this.replies.delete(id)
          callback(Error('Timed out'))
        }, milliseconds)
        this.replies.set(id, (err, result) => {
          clearTimeout(timer)
          this.replies.delete(id)
          callback(err, result)
        })
        this.send(event, data, id)
      },
    }
  }
}
