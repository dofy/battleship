import { tr } from './lib/language'
import { cloudGame, refreshPlayer } from './lib/cloudPlayer'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ToastProvider from './components/ToastProvider'
import './styles/globals.css'

const root = document.getElementById('root')

if (!root) throw new Error('Application root was not found')

const app = createRoot(root)

async function start() {
  if (cloudGame) await refreshPlayer()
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
  root.textContent = tr('Unable to start the session. Reload to retry.', '无法启动会话，请刷新页面重试。')
})
