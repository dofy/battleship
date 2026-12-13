import { tr } from '../lib/language'
export default function GameVersion() {
  return (
    <samp
      aria-label={tr('Game version ', '游戏版本 ') + __GAME_VERSION__}
      className="rounded-md bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-300"
    >
      v{__GAME_VERSION__}
    </samp>
  )
}
