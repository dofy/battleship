export const tr = (en: string, zh: string) =>
  globalThis.document?.documentElement.lang.startsWith('zh') ? zh : en

const shipNames: Record<string, string> = {
  Carrier: '航空母舰',
  Battleship: '战列舰',
  Cruiser: '巡洋舰',
  Destroyer: '驱逐舰',
  Submarine: '潜艇',
  ship: '舰船',
}

export const shipLabel = (name: string) => tr(name, shipNames[name] ?? name)

// Both the Cloudflare and Socket.IO transports send English diagnostics.
const diagnostics: Record<string, string> = {
  'Unable to start your player session': '无法启动玩家会话。',
  'Account session ended. Please sign in again': '账号会话已结束，请重新登录。',
  'Unable to verify your account. Try again': '暂时无法验证账号，请重试。',
  'This room no longer exists': '房间已不存在。',
  'This battle is open in another window': '此对局已在另一个窗口打开。',
  'Unable to contact the lobby': '无法连接到大厅。',
  'Invalid room code': '房间码无效。',
  'Reload Battleship to use the new game server': '请刷新页面以连接新的游戏服务器。',
  'Please reload to enable your player session': '请刷新页面以启用玩家会话。',
  'Please wait before starting another battle': '请稍后再创建对局。',
  'Enter a callsign first': '请先填写代号。',
  'Room temporarily unavailable. Try again': '房间暂时不可用，请重试。',
  'This room is full': '房间已满。',
  'You have another open battle': '你还有一场未结束的对局。',
  'Fleet placement is invalid': '舰队布局无效。',
  'This battle is no longer active': '对局已结束。',
  'Battle is paused': '对战已暂停。',
  'Wait for your turn': '请等待你的回合。',
  'Choose another sector': '请另选一个目标格。',
  'Choose a valid target': '请选择有效目标。',
  'That sector was already attacked': '该格已被攻击过。',
  'Failed to fetch': '网络连接失败，请重试。',
  'Load failed': '网络连接失败，请重试。',
}
export function serverMessage(message?: string) {
  if (!message) return ''
  const translated = diagnostics[message.replace(/\.$/, '')]
  if (translated) return tr(message, translated)
  const left = message.match(/^(.+) left the room$/)
  if (left) return tr(message, left[1] + ' 已离开房间。')
  const active = message.match(/^You already have an active room: ([A-Z0-9]+)$/)
  if (active) return tr(message, '你有一场未结束的对局，房间码为 ' + active[1])
  return message
}
