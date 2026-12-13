import { InstallApp } from '../InstallApp'
import GameVersion from './GameVersion'
const currentYear = new Date().getFullYear()

export default function AppFooter() {
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-zinc-800 px-4 py-4 text-center text-xs text-zinc-400 sm:px-6">
      <span>© 2021–{currentYear} Seven</span>
      <span>
        Powered by{' '}
        <a
          className="text-sky-300 hover:underline"
          href="https://yahaha.net/"
          target="_blank"
          rel="noreferrer"
        >
          yahaha.net
        </a>
      </span>
      <GameVersion />
      <InstallApp />
    </footer>
  )
}
