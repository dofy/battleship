import { Languages, Moon, Sun, Monitor, Globe } from 'lucide-react'
import { tr } from '../lib/language'
import { Picker } from '../ui/SelectField'

export default function Preferences() {
  const { theme } = document.documentElement.dataset
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor
  return (
    <div className="display-settings">
      <Picker
        label={tr('Language', '语言')}
        preference="language"
        icon={<Languages aria-hidden="true" size={17} />}
        options={[
          {
            value: 'auto',
            label: tr('Browser default', '跟随浏览器'),
            icon: <Globe size={17} aria-hidden="true" />,
          },
          { value: 'en', label: 'English' },
          { value: 'zh', label: '中文' },
        ]}
      />
      <Picker
        label={tr('Theme', '主题')}
        preference="theme"
        icon={<ThemeIcon aria-hidden="true" size={17} />}
        options={[
          {
            value: 'auto',
            label: tr('System', '跟随系统'),
            icon: <Monitor size={17} aria-hidden="true" />,
          },
          {
            value: 'light',
            label: tr('Light', '浅色'),
            icon: <Sun size={17} aria-hidden="true" />,
          },
          {
            value: 'dark',
            label: tr('Dark', '深色'),
            icon: <Moon size={17} aria-hidden="true" />,
          },
        ]}
      />
    </div>
  )
}
