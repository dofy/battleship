import { Download } from 'lucide-react'
import { useEffect, useState } from 'react'

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

let prompt: InstallPrompt | undefined
const changed = 'install-prompt-changed'
const supported = import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator

if (supported) {
  // The event can precede React while the game restores a local profile.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt = event as InstallPrompt
    window.dispatchEvent(new Event(changed))
  })
  window.addEventListener('appinstalled', () => {
    prompt = undefined
    window.dispatchEvent(new Event(changed))
  })
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
    // Browsing still works if the browser blocks offline storage.
  })
}

export function InstallApp() {
  const [available, setAvailable] = useState(!!prompt)
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const update = () => setAvailable(!!prompt)
    window.addEventListener(changed, update)
    update()
    return () => window.removeEventListener(changed, update)
  }, [])

  if (
    !supported ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone
  )
    return null
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!available && !apple && !help) return null
  const zh = document.documentElement.lang.startsWith('zh')

  function install() {
    if (!prompt) return setHelp(!help)
    const current = prompt
    prompt = undefined
    setAvailable(false)
    void current.prompt().catch(() => setHelp(true))
  }

  return (
    <>
      <button
        type="button"
        className="install-app"
        onClick={install}
        aria-expanded={!available ? help : undefined}
      >
        <Download size={16} aria-hidden="true" />
        {zh ? '安装应用' : 'Install app'}
      </button>
      {help && (
        <div className="install-help" role="status">
          {apple
            ? zh
              ? '在浏览器的分享菜单中选择「添加到主屏幕」。'
              : 'Open the Share menu in your browser and select “Add to Home Screen”.'
            : zh
              ? '请从浏览器菜单中安装此应用。'
              : 'Install this app from your browser menu.'}
        </div>
      )}
    </>
  )
}
