import { shipLabel, tr } from '../lib/language'
import { ShipArtwork } from './ShipArtwork'
import { SHIPS } from '../shared/shipUtils'
import type { RoomSnapshot } from '../shared/types'

interface GameStatsProps {
  roomState: RoomSnapshot
  myId: string | null
  sunkShipIds?: string[]
}

export default function GameStats({ roomState, myId, sunkShipIds = [] }: GameStatsProps) {
  const me = roomState.players.find(p => p?.id === myId)
  const myAttackCount = me?.attacks?.flat().filter(Boolean).length || 0

  return (
    <div className="battle-stats">
      <span className="hidden sm:block">{tr('Enemy fleet', '敌方舰队')}</span>
      <div className="enemy-manifest">
        {SHIPS.map(ship => {
          const sunk = sunkShipIds.includes(ship.id)
          const label = shipLabel(ship.name) + (sunk ? tr(' (sunk)', '（已击沉）') : tr(' (afloat)', '（未击沉）'))
          return (
            <span role="img" key={ship.id} title={label} aria-label={label} data-sunk={sunk}>
              <ShipArtwork shipId={ship.id} style={{ width: `${ship.size}em` }} state={sunk ? 'sunk' : 'afloat'} />
            </span>
          )
        })}
      </div>
      <span className="ml-auto">{tr('Shots', '射击')} <b>{myAttackCount}</b></span>
      <span>{tr('Sunk', '击沉')} <b>{sunkShipIds.length}/{SHIPS.length}</b></span>
    </div>
  )
}
