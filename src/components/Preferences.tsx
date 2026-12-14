import { useState } from 'react'
import { Globe, Volume2, VolumeX } from 'lucide-react'
import { tr } from '../lib/language'
import { setSound, soundEnabled } from '../lib/sound'
import { Picker } from '../ui/SelectField'

export default function Preferences() {
  const [audible, setAudible] = useState(soundEnabled)
  const Speaker = audible ? Volume2 : VolumeX
  return (
    <div className="display-settings">
      <button
        className="instrument"
        type="button"
        data-own-sound
        aria-label={tr('Sound effects', '音效')}
        title={audible ? tr('Mute sound effects', '关闭音效') : tr('Enable sound effects', '开启音效')}
        aria-pressed={audible}
        onClick={() => {
          setSound(!audible)
          setAudible(!audible)
        }}
      >
        <Speaker size={20} aria-hidden="true" />
      </button>
      <Picker
        label={tr('Language', '语言')}
        preference="language"
        icon={<Globe aria-hidden="true" size={18} />}
        options={[
          { value: 'auto', label: tr('Auto', '自动') },
          { value: 'en', label: 'English' },
          { value: 'zh', label: '中文' },
        ]}
      />
    </div>
  )
}
