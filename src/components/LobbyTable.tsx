import { tr } from '../lib/language'
import type { LobbyRoom } from '../shared/types'
import { FleetIcon } from './Insignia'
import { Button } from './ui/button'

interface LobbyTableProps {
  rooms: LobbyRoom[]
  onJoin: (roomId: string) => void
  disabled: boolean
}

export default function LobbyTable({ rooms, onJoin, disabled }: LobbyTableProps) {
  if (!rooms.length) {
    return (
      <div className="flex items-center gap-3 py-4 text-sm text-zinc-300">
        <FleetIcon type="join" />
        <p>{tr('No rooms open yet. Create one to invite a friend.', '暂无公开对局，可创建房间邀请好友。')}</p>
      </div>
    )
  }
  return (
    <ul className="max-h-48 space-y-2 overflow-y-auto p-1">
      {rooms.map(room => (
        <li key={room.id} className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate">{room.hostNickname}</p>
            <span className="text-xs tracking-widest text-zinc-300">{room.id}</span>
          </div>
          <Button variant="outline" disabled={disabled} onClick={() => onJoin(room.id)}>
            {tr('Join', '加入')}
          </Button>
        </li>
      ))}
    </ul>
  )
}
