import { Languages, Moon, Sun, Monitor } from 'lucide-react'
import { tr } from '../lib/language'

export default function Preferences() {
  const { language, theme } = document.documentElement.dataset
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor
  const locale = tr('Language', '语言')
  const appearance = tr('Theme', '主题')
  return (
    <div className="display-settings">
      <label title={locale}>
        <Languages aria-hidden="true" size={17} />
        <span>{tr('English', '中文')}</span>
        <select data-preference="language" aria-label={locale} defaultValue={language}>
          <option value="auto">{tr('Browser default', '跟随浏览器')}</option>
          <option value="en">English</option>
          <option value="zh">中文</option>
        </select>
      </label>
      <label title={appearance}>
        <ThemeIcon aria-hidden="true" size={17} />
        <span>
          {theme === 'dark'
            ? tr('Dark', '深色')
            : theme === 'light'
              ? tr('Light', '浅色')
              : tr('System', '跟随系统')}
        </span>
        <select data-preference="theme" aria-label={appearance} defaultValue={theme}>
          <option value="auto">{tr('System', '跟随系统')}</option>
          <option value="light">{tr('Light', '浅色')}</option>
          <option value="dark">{tr('Dark', '深色')}</option>
        </select>
      </label>
    </div>
  )
}
