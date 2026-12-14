import { InstallApp } from '../InstallApp'
import { tr } from '../lib/language'
import GameVersion from './GameVersion'
const currentYear = new Date().getFullYear()

export default function AppFooter() {
  return (
    <footer className="app-footer">
      <span>© 2021–{currentYear} Seven</span>
      <span className="credit">
        {tr('Powered by ', '由 ')}
        <a href="https://yahaha.net/" target="_blank" rel="noreferrer">yahaha.net</a>
        {tr('', ' 提供支持')}
      </span>
      <GameVersion />
      <InstallApp />
    </footer>
  )
}
