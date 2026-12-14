import Preferences from '../components/Preferences'
import { usePreferences } from '../hooks/usePreferences'
import { tr } from '../lib/language'
import { cloudGame, cloudPlayer, refreshPlayer } from '../lib/cloudPlayer'
import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, BookOpen, ChevronRight, ChevronsRight, KeyRound, LogIn, LogOut, Pencil, RefreshCw, UserRound } from 'lucide-react'
import { CompassRose, FleetIcon, Medal, Wordmark } from '../components/Insignia'
import { play } from '../lib/sound'
import '../styles/lobby.css'
import { useNavigate } from 'react-router-dom'
import { getSocket } from '../lib/socket'
import type { GameSocket } from '../lib/socket'
import type { GameMode, LobbyRoom, SocketErrorPayload } from '../shared/types'
import LobbyTable from '../components/LobbyTable'
import { useToast } from '../components/ToastProvider'
import { useLocalStats } from '../hooks/useLocalStats'
import { getOrCreatePlayerId } from '../lib/playerIdentity'
import AppFooter from '../components/AppFooter'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Switch } from '../components/ui/switch'

export default function HomePage() {
  const { lang } = usePreferences()
  useEffect(() => {
    document.title = tr('Battleship', '大海战')
  }, [lang])
  const navigate = useNavigate()
  const [nickname, setNickname] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [rooms, setRooms] = useState<LobbyRoom[]>([])
  const [isPublic, setIsPublic] = useState(true)
  const [panel, setPanel] = useState<'menu' | 'host' | 'join' | 'guide'>('menu')
  const backRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const opener = useRef<'host' | 'join' | 'guide' | null>(null)
  const [invalidField, setInvalidField] = useState('')
  const [pendingAction, setPendingAction] = useState('')
  const { stats: localStats } = useLocalStats()
  const [account, setAccount] = useState(cloudPlayer)
  useEffect(() => {
    if (!cloudGame) return
    const refresh = () => {
      void refreshPlayer().then(setAccount).catch(() => {})
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
  const stats = account?.stats ?? localStats
  const showToast = useToast()
  const socketRef = useRef<GameSocket | null>(null)
  const callsignRef = useRef<HTMLInputElement | null>(null)
  const roomCodeRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('battleship_nickname')
      if (saved) setNickname(saved)
    } catch {
      // Keep the field empty when storage is unavailable.
    }

    const socket = getSocket()
    socketRef.current = socket

    const onListResult = ({ rooms }: { rooms: LobbyRoom[] }) => setRooms(rooms)
    const onCreated    = ({ roomId }: { roomId: string }) => navigate(`/room/${roomId}`)
    const onJoined     = ({ roomState }: { roomState: { id: string } }) => navigate(`/room/${roomState.id}`)
    const onError      = ({ message }: SocketErrorPayload) => {
      setPendingAction('')
      showToast({
        title: tr('Unable to continue', '操作未完成'),
        description: message || tr('Check the room details and try again.', '请检查房间信息后重试。'),
      })
    }

    socket.on('room:list_result', onListResult)
    socket.on('room:created',     onCreated)
    socket.on('room:joined',      onJoined)
    socket.on('error',            onError)

    socket.emit('room:list')

    // 每5秒自动刷新房间列表
    const refreshInterval = setInterval(() => {
      socket.emit('room:list')
    }, 5000)

    return () => {
      socket.off('room:list_result', onListResult)
      socket.off('room:created',     onCreated)
      socket.off('room:joined',      onJoined)
      socket.off('error',            onError)
      clearInterval(refreshInterval)
    }
  }, [navigate, showToast])

  useEffect(() => {
    if (panel === 'menu') {
      if (opener.current) {
        menuRef.current?.querySelector<HTMLButtonElement>(`[data-opens="${opener.current}"]`)?.focus({ preventScroll: true })
      }
      return
    }
    backRef.current?.focus({ preventScroll: true })
    function close(event: KeyboardEvent) {
      if (event.key === 'Escape') setPanel('menu')
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [panel])

  function openPanel(next: Exclude<typeof panel, 'menu'>) {
    opener.current = next
    setInvalidField('')
    setPanel(next)
    if (next === 'join') socketRef.current?.emit('room:list')
  }

  function saveName() {
    try {
      localStorage.setItem('battleship_nickname', nickname.trim())
    } catch {
      // The battle can still continue without remembering the callsign.
    }
  }

  function handleNicknameChange(value: string) {
    setNickname(value)
    if (invalidField === 'callsign') setInvalidField('')

    try {
      localStorage.setItem('battleship_nickname', value.trim())
    } catch {
      // The callsign still works for this session when storage is unavailable.
    }
  }

  function requireCallsign(action: 'creating' | 'joining'): boolean {
    if (nickname.trim()) return true
    setInvalidField('callsign')
    callsignRef.current?.focus()
    showToast({
      title: tr('Enter a callsign first', '请先填写代号'),
      description: action === 'creating' ? tr('Required to create a battle.', '创建对局前需要填写代号。') : tr('Required to join a battle.', '加入对局前需要填写代号。'),
    })
    return false
  }

  function handleCreate(battleMode: GameMode): void {
    if (pendingAction || !requireCallsign('creating')) return
    saveName()
    setInvalidField('')
    setPendingAction('create')
    play('ready')
    socketRef.current?.emit('room:create', {
      nickname: nickname.trim(),
      isPublic: battleMode === 'online' && isPublic,
      mode: battleMode,
      playerId: getOrCreatePlayerId(),
    })
  }

  function handleJoin(id?: string): void {
    if (pendingAction || !requireCallsign('joining')) return
    const targetRoomCode = (id || roomCode).trim()
    if (targetRoomCode.length !== 6) {
      setInvalidField('roomCode')
      roomCodeRef.current?.focus()
      showToast({
        title: tr('Room code incomplete', '房间码不完整'),
        description: tr('Enter all six characters.', '请输入全部六位字符。'),
      })
      return
    }
    saveName()
    setInvalidField('')
    setPendingAction('join')
    play('lock')
    socketRef.current?.emit('room:join', {
      roomId: targetRoomCode,
      nickname: nickname.trim(),
      playerId: getOrCreatePlayerId(),
    })
  }

  const winRate = stats.wins + stats.losses > 0
    ? Math.round(stats.wins / (stats.wins + stats.losses) * 100)
    : 0

  const busy = Boolean(pendingAction)
  const guideLabel = tr('How to play', '游戏规则')
  const hostLabel = tr('Create room', '创建房间')
  const joinLabel = tr('Join battle', '加入对战')

  return (
    <div className="lobby" ref={menuRef}>
      <CompassRose />
      <div className="cinders" aria-hidden="true">
        {[72, 49, 84, 42, 81, 56, 64, 51, 88, 34, 67, 77].map((left, i) => (
          <i key={left} style={{ left: left + '%', bottom: (i * 13 % 29) + '%', animationDelay: -i * 1.3 + 's' }} />
        ))}
      </div>
      <header className="lobby-bar">
        <dl className="record" aria-label={account?.name ? tr('Account record', '账号战绩') : tr('Device record', '本机战绩')}>
          <Medal />
          <div><dt>{tr('Wins', '胜场')}</dt><dd>{stats.wins}</dd></div>
          <div><dt>{tr('Losses', '负场')}</dt><dd>{stats.losses}</dd></div>
          <div><dt>{tr('Win rate', '胜率')}</dt><dd>{winRate}%</dd></div>
        </dl>
        <div className="lobby-tools">
          {cloudGame && (
            <div className="account-links">
              {account?.name ? (
                <form method="post" action="/auth/logout">
                  <span>{account.name}</span>
                  <button type="submit" className="instrument" title={tr('Sign out', '退出登录')} aria-label={tr('Sign out', '退出登录')}>
                    <LogOut size={18} aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <a href="/auth/login" className="instrument" title={tr('Sign in / Register', '登录 / 注册')} aria-label={tr('Sign in / Register', '登录 / 注册')}>
                  <LogIn size={18} aria-hidden="true" /><span>{tr('Sign in / Register', '登录 / 注册')}</span>
                </a>
              )}
            </div>
          )}
          <button
            type="button" className="instrument" title={guideLabel} aria-label={guideLabel}
            aria-pressed={panel === 'guide'}
            data-opens="guide"
            onClick={() => panel === 'guide' ? setPanel('menu') : openPanel('guide')}
          >
            <BookOpen size={20} aria-hidden="true" />
          </button>
          <Preferences />
        </div>
      </header>

      <main className="lobby-main">
        <section className="command-menu" data-panel={panel}>
          <Wordmark />
          {panel !== 'menu' && (
            <div className="panel-heading">
              <button type="button" className="instrument" ref={backRef} onClick={() => setPanel('menu')} aria-label={tr('Back to menu', '返回主菜单')}>
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
              <h2>{panel === 'host' ? hostLabel : panel === 'join' ? joinLabel : guideLabel}</h2>
            </div>
          )}

          {panel !== 'guide' && (
            <label className="callsign">
              <UserRound aria-hidden="true" size={19} />
              <input
                ref={callsignRef}
                value={nickname}
                id="callsign"
                name="callsign"
                aria-label={tr('Your callsign', '舰长代号')}
                onChange={e => handleNicknameChange(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
                aria-invalid={invalidField === 'callsign'}
                placeholder={tr('Enter your callsign', '输入舰长代号')}
                maxLength={24}
                autoComplete="off"
                autoCapitalize="off"
                enterKeyHint="done"
              />
              <Pencil size={16} aria-hidden="true" />
            </label>
          )}

          {panel === 'menu' && (
            <nav aria-label={tr('Play', '选择对战模式')} className="mode-list">
              <button type="button" className="mode-button primary" onClick={() => handleCreate('computer')} disabled={busy}>
                <FleetIcon type="solo" />
                {busy ? tr('Starting…', '准备中…') : tr('Play vs computer', '人机对战')}
                <ChevronsRight aria-hidden="true" />
              </button>
              <button type="button" className="mode-button" data-opens="host" onClick={() => openPanel('host')} disabled={busy}>
                <FleetIcon type="host" />
                {hostLabel}
                <ChevronRight aria-hidden="true" />
              </button>
              <button type="button" className="mode-button" data-opens="join" onClick={() => openPanel('join')} disabled={busy}>
                <FleetIcon type="join" />
                <span>{joinLabel}{rooms.length > 0 && <small> ({rooms.length})</small>}</span>
                <ChevronRight aria-hidden="true" />
              </button>
            </nav>
          )}

          {panel === 'host' && (
            <div className="menu-page">
              <label htmlFor="public-room" className="flex cursor-pointer items-center justify-between gap-4">
                <span>
                  {tr('Public room', '公开房间')}
                  <span className="mt-1 block text-sm text-zinc-300">
                    {isPublic ? tr('Other captains can find and join your room.', '其他舰长可从公开对局列表加入。')
                      : tr('Invite friends by link or room code only.', '仅限通过邀请链接或房间码加入。')}
                  </span>
                </span>
                <Switch id="public-room" checked={isPublic} onCheckedChange={setIsPublic} />
              </label>
              <button type="button" className="mode-button primary" onClick={() => handleCreate('online')} disabled={busy}>
                <FleetIcon type="host" />
                {busy ? tr('Creating…', '创建中…') : tr('Create online room', '创建在线房间')}
                <ChevronsRight aria-hidden="true" />
              </button>
            </div>
          )}

          {panel === 'join' && (
            <div className="menu-page">
              <form className="flex gap-2" onSubmit={e => { e.preventDefault(); handleJoin() }}>
                <Input
                  ref={roomCodeRef}
                  value={roomCode}
                  id="room-code"
                  name="roomCode"
                  onChange={e => {
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                    if (invalidField === 'roomCode') setInvalidField('')
                  }}
                  placeholder={tr('6 character code', '六位房间码')}
                  aria-label={tr('Room code', '房间码')}
                  maxLength={6}
                  aria-invalid={invalidField === 'roomCode'}
                  className="min-w-0 flex-1 tracking-widest"
                  autoComplete="off"
                  autoCapitalize="characters"
                />
                <Button type="submit" disabled={busy}>
                  <KeyRound size={16} aria-hidden="true" />
                  {busy ? tr('Joining…', '加入中…') : tr('Join', '加入')}
                </Button>
              </form>
              <section aria-labelledby="open-battles-heading">
                <div className="mb-2 flex items-center justify-between">
                  <h3 id="open-battles-heading">{tr('Open battles', '公开对局')}</h3>
                  <Button variant="ghost" size="sm" onClick={() => { play('lock'); socketRef.current?.emit('room:list') }}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {tr('Refresh', '刷新')}
                  </Button>
                </div>
                <LobbyTable rooms={rooms} onJoin={handleJoin} disabled={busy} />
              </section>
            </div>
          )}

          {panel === 'guide' && (
            <ol className="guide menu-page">
              <li>
                <h3>{tr('Choose a battle', '选择对手')}</h3>
                {tr('Enter a callsign to play the computer or a friend. Share a room code for a private match.', '输入舰长代号后可挑战电脑或创建房间。关闭公开房间，用房间码邀请好友。')}
              </li>
              <li>
                <h3>{tr('Deploy five ships', '部署五艘舰船')}</h3>
                {tr('Leave a gap between ships, even diagonally. Tap twice to place on touchscreens. Any unfinished fleet deploys automatically after 90 seconds.', '舰船之间须留一格，斜角也不能相接。触屏上点一下预览，再点一次放置。90 秒后系统会自动布阵。')}
              </li>
              <li>
                <h3>{tr('Sink the enemy fleet', '击沉敌方舰队')}</h3>
                {tr('Choose an enemy square each turn. A cross marks a hit, a ring a miss. After 12 seconds a square is chosen for you. Sink all five ships first to win.', '每回合选择一个敌方格子。叉号表示命中，圆圈表示落空。12 秒内未选择则自动开火。先击沉敌方全部舰船即可获胜。')}
              </li>
            </ol>
          )}
        </section>
      </main>
      <AppFooter />
    </div>
  )
}
