// Run before the first paint. Preferences are device-local, independent of the account.
;(() => {
  const root = document.documentElement
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const allowed = { language: ['auto', 'zh', 'en'], theme: ['auto', 'light', 'dark'] }
  const read = (key) => {
    try {
      const value = localStorage.getItem('yahaha.' + key)
      if (allowed[key].includes(value)) return value
    } catch {}
    return 'auto'
  }
  function apply() {
    const { language, theme } = root.dataset
    root.lang = (language === 'auto' ? navigator.language : language).startsWith('zh') ? 'zh-CN' : 'en'
    root.dataset.color = theme === 'auto' ? (media.matches ? 'dark' : 'light') : theme
    root.style.colorScheme = root.dataset.color
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', root.dataset.color === 'dark' ? '#09090b' : '#eef4f9')
    window.dispatchEvent(new Event('yahaha-preferences'))
  }
  root.dataset.language = read('language')
  root.dataset.theme = read('theme')
  apply()
  media.addEventListener('change', apply)
  window.addEventListener('languagechange', apply)
  document.addEventListener('yahaha-select', (e) => {
    const input = e.target
    if (!(input instanceof HTMLButtonElement)) return
    const key = input.dataset.preference
    if (!Object.hasOwn(allowed, key) || !allowed[key].includes(e.detail)) return
    root.dataset[key] = e.detail
    try {
      localStorage.setItem('yahaha.' + key, e.detail)
    } catch {}
    apply()
  })
})()
