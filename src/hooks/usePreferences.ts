import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('yahaha-preferences', onChange)
  return () => window.removeEventListener('yahaha-preferences', onChange)
}
function snapshot() {
  const { lang, dataset } = document.documentElement
  return [lang, dataset.language].join('/')
}
export function usePreferences() {
  useSyncExternalStore(subscribe, snapshot)
  return { lang: document.documentElement.lang }
}
