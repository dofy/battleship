import Preferences from '../components/Preferences'
import { Crest, FleetIcon } from '../components/Insignia'
import { play } from '../lib/sound'
import '../styles/battle.css'
import { usePreferences } from '../hooks/usePreferences'
import { shipLabel, serverMessage, tr } from '../lib/language'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Anchor, CircleAlert, Copy, Crosshair, LogOut, RotateCcw, Share2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { getSocket } from '../lib/socket'
import type { GameSocket } from '../lib/socket'
import { getOrCreatePlayerId } from '../lib/playerIdentity'
import type { AttackAcknowledgement } from '../shared/socketTypes'
import type { AttackResult, Coordinate, GameBoard, GameResultState, RoomSnapshot, SocketErrorPayload } from '../shared/types'
import Board from '../components/Board'
import type { AttackMarker } from '../components/Board'
import ShipPlacer from '../components/ShipPlacer'
import GameStats from '../components/GameStats'
import GameOverOverlay from '../components/GameOverOverlay'
import LeaveBattleDialog from '../components/LeaveBattleDialog'
import { useToast } from '../components/ToastProvider'
import { useLocalStats } from '../hooks/useLocalStats'
import { randomPlaceShips, createEmptyBoard } from '../shared/shipUtils'
import AppFooter from '../components/AppFooter'
import { Button } from '../components/ui/button'
import { Switch } from '../components/ui/switch'

const TURN_SECONDS = 12
const COLS = ['A','B','C','D','E','F','G','H','I','J']
const CONFIRM_SHOTS_STORAGE_KEY = 'battleship_confirm_shots'

function coordLabel(row: number, col: number): string {
  return `${COLS[col]}${row + 1}`
}

function TurnCountdown({ deadline, active }: { deadline: number | null; active: boolean }) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!active || !deadline) return undefined
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [active, deadline])

  const remaining = active && deadline ? Math.max(0, deadline - now) : 0
  const seconds = Math.ceil(remaining / 1000)
  const percentage = Math.min(100, (remaining / (TURN_SECONDS * 1000)) * 100)

  return (
    <div className="ml-3 grid h-7 w-16 shrink-0 grid-rows-[1.25rem_0.25rem] content-between text-right" role="timer" aria-label={active ? tr(`${seconds} seconds remaining`,`剩余 ${seconds} 秒`) : tr('Battle paused', '对战暂停')}>
      <span className={`font-mono font-bold tabular-nums ${seconds > 0 && seconds <= 3 ? 'text-red-300' : 'text-zinc-300'}`}>
        {active && deadline ? `${seconds}${tr('s', ' 秒')}` : tr('PAUSED', '暂停')}
      </span>
      <div className="h-1 overflow-hidden rounded-full bg-zinc-700">
        <div
          className={`h-full origin-left rounded-full ${seconds > 0 && seconds <= 3 ? 'bg-red-500' : 'bg-brass'}`}
          style={{ transform: `scaleX(${percentage / 100})` }}
        />
      </div>
    </div>
  )
}

function ComputerTurnIndicator() {
  return (
    <div className="ml-3 grid h-7 w-16 shrink-0 grid-rows-[1.25rem_0.25rem] content-between text-right" role="status" aria-label={tr('Computer is thinking', '电脑正在思考')}>
      <span className="font-mono text-xs font-bold tracking-wider text-brass">{tr('THINKING…', '思考中…')}</span>
      <div className="h-1 overflow-hidden rounded-full bg-zinc-700">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-brass" />
      </div>
    </div>
  )
}

export default function RoomPage() {
  const { lang } = usePreferences()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const roomId = id?.toUpperCase() ?? ''
  const [roomState, setRoomState] = useState<RoomSnapshot | null>(null)
  const [myId, setMyId] = useState<string | null>(null)
  // Resolve notices on render so language changes preserve the match and its latest event.
  const [notice, setNotice] = useState<() => string>(() => () => '')
  const setMessage = (resolve: () => string) => setNotice(() => resolve)
  const message = notice()
  const [fatalError, setFatalError] = useState('')
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting')
  const [sunkShipIds, setSunkShipIds] = useState<string[]>([])
  const [sunkCellSet, setSunkCellSet] = useState<Set<string>>(() => new Set())
  const [rematchVotes, setRematchVotes] = useState({ votes: 0, total: 2 })
  const [gameResult, setGameResult] = useState<GameResultState | null>(null)
  const [roomClosed, setRoomClosed] = useState(false)
  const [lastAttack, setLastAttack] = useState<AttackMarker | null>(null)
  const [lastDefense, setLastDefense] = useState<AttackMarker | null>(null)
  const [defenseNotice, setDefenseNotice] = useState(false)
  const [selectedTarget, setSelectedTarget] = useState<Coordinate | null>(null)
  const [attackPending, setAttackPending] = useState(false)
  const [confirmShots, setConfirmShots] = useState(false)
  const [boardView, setBoardView] = useState<'target' | 'fleet'>('target')
  const [copied, setCopied] = useState(false)
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const socketRef = useRef<GameSocket | null>(null)
  const myIdRef = useRef<string | null>(null)
  const roomStateRef = useRef<RoomSnapshot | null>(null)
  const attackPendingRef = useRef(false)
  const earliestImpact = useRef(0)
  const recordedResultRef = useRef(false)
  const { recordWin, recordLoss } = useLocalStats()
  const showToast = useToast()

  useEffect(() => {
    document.title = roomId ? tr('Battleship — Room ', '大海战 · 房间 ')+roomId : tr('Battleship', '大海战')
  }, [roomId, lang])

  useEffect(() => {
    roomStateRef.current = roomState
  }, [roomState])

  useEffect(() => {
    try {
      setConfirmShots(localStorage.getItem(CONFIRM_SHOTS_STORAGE_KEY) === 'true')
    } catch {
      // Keep the default direct-fire mode when storage is unavailable.
    }
  }, [])

  useEffect(() => {
    if (!roomId) return undefined

    const socket = getSocket()
    const playerId = getOrCreatePlayerId()
    socketRef.current = socket
    myIdRef.current = playerId
    setMyId(playerId)

    const joinRoom = () => {
      setConnectionState('connected')
      const nickname = localStorage.getItem('battleship_nickname') || 'Guest'
      socket.emit('room:join', { roomId, nickname, playerId })
    }

    const onRoomJoined = ({ roomState: nextState }: { roomState: RoomSnapshot }) => {
      setConnectionState('connected')
      setFatalError('')
      setRoomClosed(false)
      setRoomState(nextState)
    }

    const onRoomUpdate = ({ roomState: nextState }: { roomState: RoomSnapshot }) => {
      const prev = roomStateRef.current
      const id = myIdRef.current

      if (prev && prev.status !== nextState.status) {
        if (nextState.status === 'placing') {
          setMessage(() => '')
          setBoardView('target')
          setDefenseNotice(false)
          play('lock')
        }
        if (nextState.status === 'playing') play('ready')
      }
      if (prev && id) {
        const oldOpponent = prev.players.find(player => player && player.id !== id)
        const nextOpponent = nextState.players.find(player => player && player.id !== id)
        if (oldOpponent && !oldOpponent.connected && nextOpponent?.connected) {
          setMessage(() => nextOpponent.nickname + tr(' reconnected. Battle resumed.', ' 已重连，继续对战。'))
        }
      }

      setRoomState(nextState)
    }

    const onPlaceTimeout = () => setMessage(() => tr('Placement time expired. Your fleet was deployed automatically.', '布阵时间已到，系统已自动完成部署。'))

    const onGameResult = (result: AttackResult) => {
      const {
        winner, winnerId, hit, sunk, shipId, shipName, sunkCells,
        attackerId, row, col, autoAttack, roomClosed: isClosed,
      } = result
      const wasAttacker = attackerId === myIdRef.current
      const coordinate = typeof row === 'number' && typeof col === 'number' ? coordLabel(row, col) : ''

      if (typeof row === 'number' && typeof col === 'number') {
        // One clock for the sound, the flash and the fracture. Network time
        // already spent waiting for this result counts towards the flight.
        const now = performance.now()
        const ts = wasAttacker && !autoAttack ? Math.max(now, earliestImpact.current) : now
        const marker: AttackMarker = {
          row, col, ts, result: hit ? 'hit' : 'miss', sunkShipId: sunk ? shipId : undefined,
        }
        play(sunk ? 'sunk' : hit ? 'hit' : 'miss', ts - now)
        if (wasAttacker) setLastAttack(marker)
        else {
          setLastDefense(marker)
          setDefenseNotice(true)
          setMessage(() => hit
            ? tr(`Incoming fire at ${coordinate} — our fleet was hit.`, `我方舰队在 ${coordinate} 被击中。`)
            : coordinate + tr(' — Enemy shot fell wide.', ' · 敌方未命中。'))
        }
      }

      if (wasAttacker) {
        attackPendingRef.current = false
        setAttackPending(false)
        setSelectedTarget(null)
      }

      if (sunk && sunkCells && wasAttacker) {
        setSunkCellSet(previous => {
          const next = new Set(previous)
          sunkCells.forEach(cell => next.add(`${cell.row},${cell.col}`))
          return next
        })
        if (shipId) setSunkShipIds(previous => previous.includes(shipId) ? previous : [...previous, shipId])
      }

      if (winner) {
        const isWinner = winnerId === myIdRef.current
        if (sunk) setBoardView(isWinner ? 'target' : 'fleet')
        setGameResult(isWinner ? 'win' : 'lose')
        setRoomClosed(!!isClosed)
        setMessage(() => isClosed
          ? (isWinner ? tr('Opponent did not reconnect. Victory by forfeit.', '对手未能及时重连，你获胜了。') : tr('Connection grace period expired.', '等待重连超时。'))
          : (isWinner ? coordinate + tr(' — Final hit. Enemy fleet sent to the bottom.', ' · 最后一击，敌方舰队全部沉没。') : tr('All ships lost. Your fleet has been destroyed.', '我方舰队已全部沉没。')))
        if (!recordedResultRef.current) {
          recordedResultRef.current = true
          if (isWinner) recordWin()
          else recordLoss()
        }
      } else if (wasAttacker) {
        const prefix = () => autoAttack ? tr('Auto-fired ', '自动开火 ')+coordinate : coordinate
        if (sunk) setMessage(() => prefix() + tr(` — Enemy ${shipName || 'ship'} sunk.`, ` · 已击沉敌方${shipLabel(shipName || 'ship')}。`))
        else if (hit) setMessage(() => prefix() + tr(' — Direct hit.', ' · 命中！'))
        else setMessage(() => prefix() + tr(' — Shot fell wide.', ' · 未命中。'))
      }
    }

    const onRematchVote = ({ votes, total }: { votes: number; total: number }) => setRematchVotes({ votes, total })
    const onPlayerDisconnect = ({ nickname, temporary }: { nickname: string; temporary: boolean }) => {
      if (temporary) setMessage(() => nickname + tr(' disconnected. Waiting up to 30 seconds to reconnect…', ' 已断线，最多等待 30 秒重连…'))
    }
    const onPlayerReconnected = ({ nickname }: { nickname: string }) => setMessage(() => nickname + tr(' reconnected. Battle resumed.', ' 已重连，继续对战。'))
    const onRoomClosed = ({ message: reason }: { message?: string }) => {
      setRoomClosed(true)
      if (!roomStateRef.current) setFatalError(serverMessage(reason) || tr('This room is closed.', '房间已关闭。'))
      else setMessage(() => serverMessage(reason) || tr('This room is closed.', '房间已关闭。'))
    }
    const onError = ({ code, message: errorMessage, roomId: activeRoomId }: SocketErrorPayload) => {
      attackPendingRef.current = false
      setAttackPending(false)
      setSelectedTarget(null)
      setLastAttack(previous => previous?.result === null ? null : previous)
      if (code === 'ACTIVE_ROOM' && activeRoomId) {
        navigate(`/room/${activeRoomId}`, { replace: true })
        return
      }
      if (!roomStateRef.current && code && ['ROOM_NOT_FOUND', 'ROOM_FULL', 'GAME_UNAVAILABLE'].includes(code)) {
        setFatalError(serverMessage(errorMessage) || tr('This battle is unavailable.', '当前对局不可用。'))
      } else {
        showToast({
          title: tr('Action failed', '操作失败'),
          description: errorMessage || tr('Something went wrong. Please try again.', '出了点问题，请重试。'),
        })
      }
    }
    const onDisconnect = () => setConnectionState('reconnecting')
    const onConnectError = () => setConnectionState('reconnecting')

    socket.on('connect', joinRoom)
    socket.on('room:joined', onRoomJoined)
    socket.on('room:update', onRoomUpdate)
    socket.on('place:timeout', onPlaceTimeout)
    socket.on('game:result', onGameResult)
    socket.on('game:rematch_vote', onRematchVote)
    socket.on('player:disconnect', onPlayerDisconnect)
    socket.on('player:reconnected', onPlayerReconnected)
    socket.on('room:closed', onRoomClosed)
    socket.on('error', onError)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onConnectError)

    if (socket.connected) joinRoom()

    return () => {
      socket.off('connect', joinRoom)
      socket.off('room:joined', onRoomJoined)
      socket.off('room:update', onRoomUpdate)
      socket.off('place:timeout', onPlaceTimeout)
      socket.off('game:result', onGameResult)
      socket.off('game:rematch_vote', onRematchVote)
      socket.off('player:disconnect', onPlayerDisconnect)
      socket.off('player:reconnected', onPlayerReconnected)
      socket.off('room:closed', onRoomClosed)
      socket.off('error', onError)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onConnectError)
    }
  }, [navigate, roomId, recordLoss, recordWin, showToast])

  useEffect(() => {
    if (roomState?.currentTurn !== myId || roomState?.status !== 'playing') {
      setSelectedTarget(null)
      attackPendingRef.current = false
      setAttackPending(false)
    }
  }, [myId, roomState?.currentTurn, roomState?.status])

  const dismissGameResult = useCallback(() => setGameResult(null), [])

  function handleTargetSelect(row: number, col: number): void {
    if (attackPendingRef.current || roomState?.currentTurn !== myId) return

    const isConfirmedTarget = selectedTarget?.row === row && selectedTarget?.col === col
    if (confirmShots && !isConfirmedTarget) {
      play('lock')
      setSelectedTarget({ row, col })
      setMessage(() => coordLabel(row, col) + tr(' locked — select the same sector again to fire.', ' 已锁定，再点一次即可开火。'))
      return
    }

    fireAt(row, col)
  }

  function fireAt(row: number, col: number): void {
    if (attackPendingRef.current) return
    const actionId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${row}-${col}`
    earliestImpact.current = performance.now() + 145
    play('fire')
    attackPendingRef.current = true
    setAttackPending(true)
    setLastAttack({ row, col, result: null, ts: earliestImpact.current })
    socketRef.current?.timeout(5000).emit('game:attack', { row, col, actionId }, (error: Error | null, response?: AttackAcknowledgement) => {
      if (error || !response?.ok) {
        attackPendingRef.current = false
        setAttackPending(false)
        setLastAttack(previous => previous?.result === null ? null : previous)
        showToast({
          title: tr('Shot not sent', '未能开火'),
          description: response?.message || tr('The shot was not confirmed. Try again.', '未能确认本次射击，请重试。'),
        })
      }
    })
  }

  function handleConfirmShotsToggle(): void {
    const nextValue = !confirmShots
    setConfirmShots(nextValue)
    setSelectedTarget(null)
    setMessage(() => nextValue
      ? tr('Target lock on — select the same sector twice to fire.', '已开启二次确认，连续选择同一格即可开火。')
      : tr('Weapons free — select a sector to fire immediately.', '已关闭二次确认，选择目标即可开火。'))
    try {
      localStorage.setItem(CONFIRM_SHOTS_STORAGE_KEY, String(nextValue))
    } catch {
      // The setting still applies for this page session.
    }
  }

  function handleSubmitBoard(board: GameBoard): void {
    socketRef.current?.emit('place:submit', { board })
  }

  function handleRandomBoard(): GameBoard {
    return randomPlaceShips(createEmptyBoard())
  }

  function handleLeave(): void {
    if (roomState?.status === 'playing') {
      setLeaveDialogOpen(true)
      return
    }
    leaveRoom()
  }

  function leaveRoom(): void {
    socketRef.current?.emit('room:leave')
    navigate('/')
  }

  function handleRematch(): void {
    setSunkShipIds([])
    setSunkCellSet(new Set())
    setRematchVotes({ votes: 0, total: 2 })
    setMessage(() => tr('Rematch requested. Waiting for your opponent…', '已申请再战，等待对方同意…'))
    setGameResult(null)
    setLastAttack(null)
    setLastDefense(null)
    setSelectedTarget(null)
    setRoomClosed(false)
    recordedResultRef.current = false
    socketRef.current?.emit('game:rematch')
  }

  async function copyInvite(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      showToast({
        title: tr('Copy failed', '复制失败'),
        description: tr('Share the six-character room code instead.', '请改为分享六位房间码。'),
      })
    }
  }

  async function shareInvite(): Promise<void> {
    if (!navigator.share) return copyInvite()
    try {
      await navigator.share({ title: tr('Battleship challenge', '海战邀请'), text: tr('Join room ', '加入房间 ')+roomId, url: window.location.href })
    } catch (error) {
      if (!(error instanceof Error) || error.name !== 'AbortError') await copyInvite()
    }
  }

  if (fatalError) {
    return (
      <main className="ocean-stage flex min-h-dvh items-center justify-center px-4 text-zinc-100">
        <div className="deck-panel w-full max-w-sm p-6 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full border border-red-900/60 bg-red-950/30 text-red-300">
            <CircleAlert className="size-6" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold">{tr('Unable to join battle', '无法加入对局')}</h1>
          <p role="alert" className="mt-2 text-sm text-zinc-300">{fatalError}</p>
          <Button onClick={() => navigate('/')} variant="outline" className="mt-5 w-full border-zinc-600 bg-transparent">
            {tr('Back to Lobby', '返回大厅')}
          </Button>
        </div>
      </main>
    )
  }

  if (!roomState) {
    return (
      <main className="ocean-stage flex min-h-dvh items-center justify-center text-zinc-100">
        <div className="space-y-3 text-center" role="status">
          <Crest />
          <p className="tracking-widest text-zinc-400">{connectionState === 'reconnecting' ? tr('RECONNECTING…', '正在重连…') : tr('CONNECTING…', '正在连接…')}</p>
        </div>
      </main>
    )
  }

  const me = roomState.players.find(player => player?.id === myId)
  const opponent = roomState.players.find(player => player && player.id !== myId)
  const status = roomState.status
  const isMyTurn = status === 'playing' && roomState.currentTurn === myId
  const isComputerBattle = roomState.mode === 'computer'
  const opponentIsComputer = opponent?.isComputer === true
  const opponentName = opponentIsComputer ? tr('Admiral CPU', '电脑舰长') : opponent?.nickname
  const opponentConnected = opponent?.connected !== false
  const canTarget = isMyTurn && opponentConnected && !attackPending && connectionState === 'connected'
  const visibleSunkShipIds = roomState.sunkShipIds || sunkShipIds
  const visibleSunkCells = new Set<string>(sunkCellSet)
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      const cell = opponent?.board[row][col]
      if (cell?.attacked && cell.shipId && visibleSunkShipIds.includes(cell.shipId)) visibleSunkCells.add(`${row},${col}`)
    }
  }
  const finalShot = gameResult === 'win' ? lastAttack : lastDefense
  const defaultMessage = status === 'playing'
    ? (!opponentConnected
      ? tr('Battle paused while your opponent reconnects.', '对局暂停，等待对方重连。')
      : isMyTurn
        ? (confirmShots ? tr('Target lock required — select the same sector twice.', '请选择目标，再点一次确认开火。') : tr('Fire at will — select a target.', '选择目标即可开火。'))
        : opponentIsComputer
          ? tr(`${opponent.nickname} is plotting a firing solution…`, '电脑正在选择目标…')
          : (opponent?.nickname ?? tr('Opponent', '对手')) + tr(' has the watch…', ' 正在行动…'))
    : status === 'finished' ? tr('Battle complete.', '对局结束。') : ''
  return (
    <div className="battle ocean-stage" data-status={status}>
      {gameResult && (
        <GameOverOverlay
          result={gameResult}
          enemyBoard={opponent?.board}
          sunkCount={visibleSunkShipIds.length}
          onDismiss={dismissGameResult}
          sunkAt={!roomClosed && finalShot?.sunkShipId ? finalShot.ts : undefined}
        />
      )}
      <LeaveBattleDialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        onConfirm={leaveRoom}
        opponentName={opponentName}
      />

      <header className="room-bar">
        <div className="room-identity">
          <Crest />
          <strong>{tr('Battleship', '大海战')}</strong>
          <span>{isComputerBattle ? tr('VS CPU', '人机对战') : roomId}</span>
        </div>
        <Preferences />
        <Button onClick={handleLeave} variant={status === 'playing' ? 'destructive' : 'outline'} className="text-sm">
          <LogOut size={16} aria-hidden="true" />
          {status === 'playing' ? tr('Forfeit', '认输') : tr('Leave', '离开')}
        </Button>
      </header>

      {connectionState === 'reconnecting' && (
        <div role="status" className="bg-amber-950 px-4 py-2 text-center text-sm text-amber-200">
          {tr('Connection lost. Reconnecting without leaving the battle…', '连接已断开，正在重连，请勿离开对局。')}
        </div>
      )}

      <main className="room-main">
        {(status === 'playing' || status === 'finished' || message) && (
          <div className="dispatch deck-panel" data-turn={isMyTurn}>
            <div className="report" aria-live="polite">
              {status === 'playing' && (
                <strong>{!opponentConnected ? tr('Paused', '暂停') : isMyTurn ? tr('Your turn', '我方回合') : tr('Enemy turn', '敌方回合')}</strong>
              )}
              <span>{message || defaultMessage}</span>
            </div>
            {status === 'playing' && (opponentIsComputer && !isMyTurn
              ? <ComputerTurnIndicator />
              : <TurnCountdown active={opponentConnected} deadline={roomState.turnDeadline} />)}
          </div>
        )}

        {status === 'waiting' && (
          <section className="waiting deck-panel">
            <div className="beacon"><FleetIcon type="join" /></div>
            <h1 className="text-2xl font-semibold">{tr('Waiting for a captain', '等待对手加入')}</h1>
            <p className="text-sm text-slate-300">
              {roomState.isPublic ? tr('Room listed publicly. You can also share this code.', '房间已公开，也可分享房间码邀请好友。')
                : tr('Private room. Share the code or invite link.', '私密房间，请分享房间码或邀请链接。')}
            </p>
            <strong className="select-all font-mono text-4xl tracking-widest text-brass">{roomId}</strong>
            <div className="flex w-full flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={copyInvite} className="flex-1 text-sm">
                <Copy className="size-4" aria-hidden="true" />
                {copied ? tr('Copied', '已复制') : tr('Copy link', '复制链接')}
              </Button>
              <Button onClick={shareInvite} className="flex-1 text-sm">
                <Share2 className="size-4" aria-hidden="true" />
                {tr('Share invite', '分享邀请')}
              </Button>
            </div>
          </section>
        )}

        {status === 'placing' && me && (
          <div className="flex justify-center">
            <ShipPlacer placingDeadline={roomState.placingDeadline} onSubmit={handleSubmitBoard} onRandom={handleRandomBoard} />
          </div>
        )}

        {(status === 'playing' || status === 'finished') && me && opponent && (
          <section className="battle-charts">
            <GameStats roomState={roomState} myId={myId} sunkShipIds={visibleSunkShipIds} />

            <div className="grid grid-cols-2 gap-2 md:hidden" aria-label={tr('Board view', '棋盘视图')}>
              <Button
                aria-pressed={boardView === 'target'}
                onClick={() => setBoardView('target')}
                variant={boardView === 'target' ? 'tactical' : 'outline'}
              >
                <Crosshair size={18} aria-hidden="true" />
                {tr('Target Grid', '目标海域')}
              </Button>
              <Button
                aria-pressed={boardView === 'fleet'}
                onClick={() => { setBoardView('fleet'); setDefenseNotice(false) }}
                variant={boardView === 'fleet' ? 'tactical' : 'outline'}
                className="relative"
              >
                <Anchor size={18} aria-hidden="true" />
                {tr('My Fleet', '我方舰队')}
                {defenseNotice && boardView !== 'fleet' && <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-red-400" aria-label={tr('New attack on your fleet', '我方舰队遭到攻击')} />}
              </Button>
            </div>

            <div className="grid items-start gap-6 md:grid-cols-2">
              <div className={`w-full min-w-0 ${boardView === 'target' ? 'block' : 'hidden md:block'}`}>
                <Board
                  enemy
                  board={opponent.board}
                  onCellClick={handleTargetSelect}
                  interactive={canTarget}
                  label={`${tr('Target: ', '目标海域 · ')}${opponentName}${opponentConnected ? '' : tr(' (disconnected)', '（已断线）')}`}
                  lastAttack={lastAttack}
                  selectedCell={selectedTarget}
                  pendingCell={attackPending && lastAttack?.result === null ? lastAttack : null}
                  sunkCells={visibleSunkCells}
                  headerAction={status === 'playing' ? (
                    <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-xs text-slate-300 hover:text-white">
                      <span>{tr('Confirm', '二次确认')}</span>
                      <Switch
                        checked={confirmShots}
                        onCheckedChange={handleConfirmShotsToggle}
                        aria-label={tr('Confirm shots', '开火前二次确认')}
                        className="h-5 w-9 [&>span]:size-3.5 [&>span]:data-[state=checked]:translate-x-4"
                      />
                    </label>
                  ) : undefined}
                />
              </div>
              <div className={`w-full min-w-0 ${boardView === 'fleet' ? 'block' : 'hidden md:block'}`}>
                <Board board={me.board} label={tr('Fleet: ', '我方舰队 · ')+me.nickname} lastAttack={lastDefense} />
              </div>
            </div>

          </section>
        )}

        {status === 'finished' && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {roomState.canRematch && !roomClosed && (
              <Button onClick={handleRematch} size="lg" className="tracking-widest">
                <RotateCcw className="size-4" aria-hidden="true" />
                {tr('Rematch', '再来一局')} <span className="text-sm font-medium tracking-normal">({rematchVotes.votes}/{rematchVotes.total})</span>
              </Button>
            )}
            <Button onClick={handleLeave} variant="secondary" size="lg">
              {tr('Back to Lobby', '返回大厅')}
            </Button>
          </div>
        )}
      </main>
      <AppFooter />
    </div>
  )
}
