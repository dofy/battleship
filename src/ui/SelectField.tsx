import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { bindPicker } from './picker.js'
import './picker.css'

type Option = { value: string; label: string; icon?: ReactNode; detail?: string }
type Props = {
  label: string
  options: Option[]
  disabled?: boolean
  icon?: ReactNode
} & (
  | { preference: 'language' | 'theme'; value?: never; onPick?: never }
  | { preference?: never; value: string; onPick: (value: string) => void }
)

export function Picker({ label, options, preference, value, onPick, disabled, icon }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const pick = useEffectEvent((next: string) => onPick?.(next))
  useEffect(() => bindPicker(trigger.current!, pick), [])
  const current = preference ? document.documentElement.dataset[preference] : value
  const chosen = options.find((option) => option.value === current) ?? options[0]
  function content(option: Option, collapsed = false) {
    return (
      <>
        {(collapsed ? icon : null) ?? option.icon}
        <span className="pick-text">{option.label}</span>
        {option.detail && <span className="pick-detail">{option.detail}</span>}
      </>
    )
  }
  return (
    <div className="picker">
      <button
        type="button"
        ref={trigger}
        className="pick-trigger"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-controls={id}
        data-preference={preference}
        disabled={disabled || !options.length}
        aria-description={[chosen?.label, chosen?.detail].filter(Boolean).join(' · ')}
      >
        {chosen && content(chosen, true)}
        <ChevronDown className="pick-chevron" aria-hidden="true" />
      </button>
      <div className="pick-menu" role="listbox" id={id} aria-label={label} popover="manual" hidden>
        {options.map((option, i) => (
          <div
            key={option.value}
            role="option"
            id={id + '-' + i}
            data-value={option.value}
            aria-selected={option === chosen}
          >
            {content(option)}
            <Check aria-hidden="true" className="pick-check" />
          </div>
        ))}
      </div>
    </div>
  )
}
