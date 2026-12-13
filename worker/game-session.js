export const loginTTL = 600
export const sessionTTL = 7 * 86400

export async function allowedGameSession(env, subject, startedAt) {
  const response = await env.ACCOUNTS.fetch('https://profiles.internal/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subject, startedAt }),
    signal: AbortSignal.timeout(4000),
  })
  if (response.status === 403) return false
  if (response.status !== 204) throw Error('Account session check unavailable')
  return true
}

export async function checkBattleSocket(env, socket) {
  if (socket.readyState !== 1) return false
  const peer = socket.deserializeAttachment()
  if (!peer?.subject) return true
  try {
    if (
      (peer.expires === undefined || peer.expires > Date.now()) &&
      await allowedGameSession(env, peer.subject, peer.startedAt ?? 0)
    ) return true
  } catch {
    socket.close(1013, 'Account session check unavailable')
    return false
  }
  socket.close(4003, 'Account session ended. Please sign in again.')
  return false
}
