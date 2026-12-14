import { tr } from './lib/language'
import { cloudGame, refreshPlayer } from './lib/cloudPlayer'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { RefreshCw } from 'lucide-react'
import { Crest } from './components/Insignia'
import { Button } from './components/ui/button'
import AppFooter from './components/AppFooter'
import ToastProvider from './components/ToastProvider'
import './styles/globals.css'

const root = document.getElementById('root')

if (!root) throw new Error('Application root was not found')

const app = createRoot(root)

async function start() {
  if (cloudGame) await refreshPlayer()
  else if (!navigator.onLine) throw new Error('Offline')
  app.render(
    <StrictMode>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}
void start().catch(() => {
  const retry = () => window.location.reload()
  window.addEventListener('online', retry, { once: true })
  const message = navigator.onLine
    ? tr(
        'Unable to start your player session. Please try again in a moment.',
        '暂时无法启动玩家会话，请稍后重试。',
      )
    : tr(
        'You’re offline. Both live battles and computer games need a connection. We’ll retry when you’re back online.',
        '当前已离线。好友对战和人机对战都需要联网，恢复网络后将自动重试。',
      )
  app.render(
    <div className="ocean-stage flex min-h-dvh flex-col text-zinc-100">
      <main className="deck-panel m-auto flex max-w-md flex-col items-center gap-4 p-6 text-center">
        <Crest />
        <h1 className="text-2xl font-bold">{tr('Battleship', '大海战')}</h1>
        <p className="text-zinc-300" role="status">
          {message}
        </p>
        <Button onClick={retry}>
          <RefreshCw size={16} aria-hidden="true" />
          {tr('Retry', '重试')}
        </Button>
      </main>
      <AppFooter />
    </div>,
  )
})
