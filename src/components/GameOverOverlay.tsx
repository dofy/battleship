import { useEffect, useRef, useState } from 'react'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { ChevronsRight } from 'lucide-react'
import { SINK_MS } from '../lib/impact'
import { tr } from '../lib/language'
import { play } from '../lib/sound'
import type { GameBoard, GameResultState } from '../shared/types'
import ResultEmblem from './ResultEmblem'
import ResultParticles from './ResultParticles'
import { Button } from './ui/button'
import '../styles/result.css'

interface GameOverOverlayProps {
  result: GameResultState
  enemyBoard?: GameBoard
  sunkCount: number
  sunkAt?: number
  onDismiss: () => void
}

export default function GameOverOverlay({ result, enemyBoard, sunkCount, onDismiss, sunkAt }: GameOverOverlayProps) {
  const isWin = result === 'win'
  const [visible, setVisible] = useState(sunkAt === undefined)
  const played = useRef(false)

  useEffect(() => {
    if (!visible && sunkAt !== undefined) {
      const wait = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0 : Math.max(0, sunkAt + SINK_MS - performance.now())
      const reveal = setTimeout(() => setVisible(true), wait)
      return () => clearTimeout(reveal)
    }
    if (!played.current) {
      played.current = true
      play(result)
    }
    const timeout = setTimeout(onDismiss, 12_000)
    return () => clearTimeout(timeout)
  }, [onDismiss, result, sunkAt, visible])

  if (!visible && sunkAt !== undefined) return null

  const shots = enemyBoard?.flat().filter(cell => cell.attacked) ?? []
  const hits = shots.filter(cell => cell.hasShip).length
  const accuracy = shots.length ? Math.round(100 * hits / shots.length) + '%' : '—'

  return (
    <AlertDialog.Root open onOpenChange={open => { if (!open) onDismiss() }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="result-sky" data-win={isWin} onClick={onDismiss}>
          <ResultParticles win={isWin} />
        </AlertDialog.Overlay>
        <AlertDialog.Content className="result" data-win={isWin}>
          <ResultEmblem win={isWin} />
          <AlertDialog.Title className="result-title">
            <span>{isWin ? tr('Victory', '胜利') : tr('Defeat', '战败')}</span>
          </AlertDialog.Title>
          <AlertDialog.Description className="sr-only">
            {tr('Battle complete. Continue to review the final charts.', '对局结束，继续查看双方最终海图。')}
          </AlertDialog.Description>
          <dl className="result-stats">
            <div><dt>{tr('Shots', '射击次数')}</dt><dd>{shots.length}</dd></div>
            <div><dt>{tr('Accuracy', '命中率')}</dt><dd>{accuracy}</dd></div>
            <div><dt>{tr('Ships sunk', '击沉敌舰')}</dt><dd>{sunkCount}</dd></div>
          </dl>
          <AlertDialog.Cancel asChild>
            <Button className="result-continue" size="lg">
              {tr('Continue', '继续')} <ChevronsRight size={20} aria-hidden="true" />
            </Button>
          </AlertDialog.Cancel>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
