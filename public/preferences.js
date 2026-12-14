// Language follows the browser until the captain makes a choice.
;(() => {
  const root = document.documentElement
  const languages = ['auto', 'zh', 'en']
  function apply() {
    const { language } = root.dataset
    root.lang = (language === 'auto' ? navigator.language : language).startsWith('zh') ? 'zh-CN' : 'en'
    window.dispatchEvent(new Event('yahaha-preferences'))
  }
  root.dataset.language = 'auto'
  try {
    const saved = localStorage.getItem('yahaha.language')
    if (languages.includes(saved)) root.dataset.language = saved
  } catch {}
  apply()
  window.addEventListener('languagechange', apply)
  document.addEventListener('yahaha-select', (e) => {
    if (!(e.target instanceof HTMLButtonElement) || e.target.dataset.preference !== 'language') return
    if (!languages.includes(e.detail)) return
    root.dataset.language = e.detail
    try { localStorage.setItem('yahaha.language', e.detail) } catch {}
    apply()
  })
})()
