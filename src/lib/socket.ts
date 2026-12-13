import { io } from 'socket.io-client'
import type { Socket } from 'socket.io-client'
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/socketTypes'

import { CloudSocket } from './cloudSocket'
import { cloudGame } from './cloudPlayer'

export type GameSocket = Pick<Socket<ServerToClientEvents, ClientToServerEvents>, 'connected' | 'on' | 'off' | 'emit' | 'timeout'> | CloudSocket

let socket: GameSocket | null = null

export function getSocket(): GameSocket {
  if (!socket) {
    socket = cloudGame ? new CloudSocket() : io()
  }
  return socket
}
