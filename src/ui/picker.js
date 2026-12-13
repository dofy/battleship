// A select-only combobox. Keep focus on the trigger so this also works inside modal dialogs.
export function bindPicker(button, onPick) {
  const menu = document.getElementById(button.getAttribute('aria-controls'))
  let active,
    listeners,
    query = '',
    lastKey = 0
  const items = () => Array.from(menu.querySelectorAll('[role="option"]'))
  const selected = () => menu.querySelector('[aria-selected="true"]')
  const viewport = window.visualViewport

  function highlight(option) {
    active?.removeAttribute('data-active')
    active = option
    if (!active) return
    active.setAttribute('data-active', '')
    button.setAttribute('aria-activedescendant', active.id)
    const top = active.offsetTop
    if (top < menu.scrollTop) menu.scrollTop = Math.max(0, top - 5)
    else if (top + active.offsetHeight > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = top + active.offsetHeight - menu.clientHeight + 5
  }

  function close() {
    if (!listeners) return
    listeners.abort()
    listeners = undefined
    query = ''
    highlight(null)
    button.removeAttribute('aria-activedescendant')
    button.setAttribute('aria-expanded', 'false')
    if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover()
    menu.hidden = true
  }

  function place() {
    const rect = button.getBoundingClientRect()
    const left = (viewport?.offsetLeft ?? 0) + 10
    const right = left + (viewport?.width ?? innerWidth) - 20
    const top = (viewport?.offsetTop ?? 0) + 10
    const bottom = top + (viewport?.height ?? innerHeight) - 20
    const above = rect.top - top - 6,
      below = bottom - rect.bottom - 6
    const dialog = button.closest('dialog')?.getBoundingClientRect()
    if (
      rect.bottom <= Math.max(top, dialog?.top ?? top) ||
      rect.top >= Math.min(bottom, dialog?.bottom ?? bottom)
    )
      return close()
    const width = Math.min(right - left, Math.max(rect.width, 184))
    menu.style.width = width + 'px'
    menu.style.left = Math.max(left, Math.min(rect.left, right - width)) + 'px'
    const up = below < Math.min(menu.scrollHeight + 2, 284) && above > below
    menu.style.maxHeight = Math.min(284, Math.max(0, up ? above : below)) + 'px'
    menu.style.top = (up ? rect.top - menu.offsetHeight - 6 : rect.bottom + 6) + 'px'
  }

  function open() {
    if (listeners || button.disabled || !items().length) return
    button.focus({ preventScroll: true })
    listeners = new AbortController()
    const { signal } = listeners
    menu.hidden = false
    if (menu.showPopover) menu.showPopover()
    button.setAttribute('aria-expanded', 'true')
    place()
    if (!listeners) return
    highlight(selected() || items()[0])
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!button.contains(e.target) && !menu.contains(e.target)) close()
      },
      { capture: true, signal },
    )
    document.addEventListener(
      'scroll',
      (e) => {
        if (!menu.contains(e.target)) place()
      },
      { capture: true, signal },
    )
    window.addEventListener('resize', place, { signal })
    viewport?.addEventListener('resize', place, { signal })
    viewport?.addEventListener('scroll', place, { signal })
    window.addEventListener('blur', close, { signal })
  }

  function commit(option) {
    if (!option || !listeners) return
    const value = option.dataset.value
    close()
    if (button.dataset.preference) {
      button.dispatchEvent(new CustomEvent('yahaha-select', { bubbles: true, detail: value }))
    } else onPick(value)
  }

  function keydown(e) {
    if (e.isComposing || e.ctrlKey || e.metaKey) return
    if (e.key === 'Tab') return close()
    if (e.key === 'Escape' && !listeners) return
    const keys = ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape']
    if (!keys.includes(e.key) && (e.key.length !== 1 || e.altKey)) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') return close()
    if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) listeners ? commit(active) : open()
      return
    }
    const wasOpen = !!listeners
    open()
    if (!listeners) return
    const options = items()
    const index = options.indexOf(active)
    if (e.key === 'Home') highlight(options[0])
    else if (e.key === 'End') highlight(options.at(-1))
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (wasOpen) highlight(options[index + (e.key === 'ArrowDown' ? 1 : -1)] || active)
    } else {
      const now = Date.now()
      query = (now - lastKey < 650 ? query : '') + e.key.toLowerCase()
      lastKey = now
      const match = options.find((option) =>
        option.querySelector('.pick-text').textContent.trim().toLowerCase().startsWith(query),
      )
      if (match) highlight(match)
    }
  }

  const lifetime = new AbortController()
  const { signal } = lifetime
  button.addEventListener('click', () => (listeners ? close() : open()), { signal })
  button.addEventListener('keydown', keydown, { signal })
  button.addEventListener('blur', close, { signal })
  menu.addEventListener('mousedown', (e) => e.preventDefault(), { signal })
  menu.addEventListener('click', (e) => commit(e.target.closest('[role="option"]')), { signal })
  return () => {
    close()
    lifetime.abort()
  }
}
