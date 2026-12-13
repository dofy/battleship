import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('yahaha-preferences', onChange)
  return () => window.removeEventListener('yahaha-preferences', onChange)
}
function snapshot() {
  const { lang, dataset } = document.documentElement
  return [lang, dataset.language, dataset.theme, dataset.color].join('/')
}
export function usePreferences() {
  useSyncExternalStore(subscribe, snapshot)
  const { lang, dataset } = document.documentElement
  return { lang, color: dataset.color === 'light' ? ('light' as const) : ('dark' as const) }
}
