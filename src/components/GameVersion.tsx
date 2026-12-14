import { tr } from '../lib/language'
export default function GameVersion() {
  return (
    <samp
      aria-label={tr('Game version ', '游戏版本 ') + __GAME_VERSION__}
      className="tracking-widest"
    >
      v{__GAME_VERSION__}
    </samp>
  )
}
