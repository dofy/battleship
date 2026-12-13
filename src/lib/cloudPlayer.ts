import type { LocalStats } from '../hooks/useLocalStats'
export const cloudGame = import.meta.env.VITE_RUNTIME === 'cloudflare'
export interface CloudPlayer {
  player: string
  name: string | null
  stats: LocalStats | null
}
let current: CloudPlayer | null = null
export function cloudPlayer() {
  return current
}
export async function refreshPlayer() {
  const res = await fetch('/api/me', { cache: 'no-store' })
  if (!res.ok) throw new Error('Unable to start your player session.')
  current = (await res.json()) as CloudPlayer
  return current
}
