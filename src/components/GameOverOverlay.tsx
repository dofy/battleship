import { useEffect, useState } from 'react'
import { SINK_MS } from '../lib/impact'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { tr } from '../lib/language'
import type { GameResultState } from '../shared/types'
import { Crest, Medal } from './Insignia'
import { Button } from './ui/button'

interface GameOverOverlayProps {
  result: GameResultState
  sunkAt?: number
  onDismiss: () => void
}

export default function GameOverOverlay({ result, onDismiss, sunkAt }: GameOverOverlayProps) {
  const isWin = result === 'win'
  const [visible, setVisible] = useState(sunkAt === undefined)

  useEffect(() => {
    if (!visible && sunkAt !== undefined) {
      const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0 : Math.max(0, sunkAt + SINK_MS - performance.now())
      const reveal = setTimeout(() => setVisible(true), wait)
      return () => clearTimeout(reveal)
    }
    const timeout = setTimeout(onDismiss, 12_000)
    return () => clearTimeout(timeout)
  }, [onDismiss, sunkAt, visible])

  if (!visible && sunkAt !== undefined) return null

  return (
    <AlertDialog.Root open onOpenChange={open => { if (!open) onDismiss() }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="battle-dialog-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-sm" onClick={onDismiss} />
        <AlertDialog.Content className="battle-dialog-content result deck-panel" data-win={isWin}>
          {isWin ? <Medal /> : <Crest />}
          <AlertDialog.Title className="text-5xl font-bold tracking-widest">
            {isWin ? tr('Victory', '胜利') : tr('Defeat', '战败')}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-slate-300">
            {tr('Battle complete. Review the final charts.', '对局结束，可查看双方最终海图。')}
          </AlertDialog.Description>
          <AlertDialog.Cancel asChild>
            <Button className="w-full">{tr('Continue', '继续')}</Button>
          </AlertDialog.Cancel>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
