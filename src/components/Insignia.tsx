import { tr } from '../lib/language'

const star = 'M0-10 2.6-3.4 9.8-3 4.2 1.6 6 8.6 0 4.7-6 8.6-4.2 1.6-9.8-3-2.6-3.4Z'

export function Medal() {
  return (
    <svg viewBox="-32 -30 64 60" className="medal" aria-hidden="true" fill="currentColor">
      <path d={star} transform="scale(1.48)" />
      {[1, -1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M-4 26Q25 19 22-10Q25 20-4 27" />
          <path d="M21-7Q15-13 19-21Q24-16 21-7"/>
          {[0, 23, 46, 69, 92].map(angle => (
            <path key={angle} transform={`rotate(${angle} 0 2)`} d="M22 0Q22-7 29-12Q30-4 22 0M21 0Q15-4 15-11Q21-9 21 0" />
          ))}
        </g>
      ))}
    </svg>
  )
}

export function Crest() {
  return (
    <svg viewBox="-108 -26 216 52" className="crest" aria-hidden="true" fill="currentColor">
      <circle cy="-16" r="6" fill="none" stroke="currentColor" strokeWidth="4"/>
      <path d="M-2.5-10h5V15Q10 13 14 6l-5-1 10-6 1 12-3-2Q14 17 0 23-14 17-17 9l-3 2 1-12 10 6-5 1q4 7 11.5 9Z"/>
      <path d="M-11-8h22v4h-22z"/>
      {[1, -1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M24-5H84L73 1H25ZM25 4h41l-10 5H25ZM23 12h26l-9 4H20Z" />
          <path d={star} transform="translate(43 -16) scale(.58)" />
          <path d={star} transform="translate(98 -3) scale(.62)" />
        </g>
      ))}
    </svg>
  )
}

// Outlines keep the two wordmarks independent of the system's installed fonts.
export function Wordmark() {
  const chinese = tr('en', 'zh') === 'zh'
  return (
    <h1 className="wordmark">
      <span className="sr-only">{tr('Battleship', '大海战')}</span>
      <Crest />
      <svg className="title-art" viewBox={chinese ? '0 0 346 100' : '0 0 478 84'} aria-hidden="true">
        <defs>
          <linearGradient id="steel" x2="0" y2="1">
            <stop stopColor="#fff"/>
            <stop offset=".55" stopColor="#e0e0e0"/>
            <stop offset="1" stopColor="#9b9b9b"/>
          </linearGradient>
        </defs>
        <g fill="url(#steel)" fillRule="evenodd">
          {chinese ? (
            <>
              <path d="M43 1H65V24H104V42H68Q74 65 106 80L96 99Q66 86 54 58Q43 84 10 99L0 81Q34 65 40 42H3V24H43Z" />
              <path transform="translate(119)" d="M6 1 28 12 20 28 0 16ZM5 29 26 40 18 55 0 44ZM0 91 13 58 28 64 16 99ZM42 0 61 3 58 9H103V23H51L48 28H99L98 47H106V61H97L96 70H103V84H95L93 94 87 99H65L62 87H75L76 84H28L31 61H24V47H33L35 34 26 27ZM51 41 50 48H62L55 41ZM66 41 72 48H79L80 41ZM49 61 48 70H60L53 61ZM65 61 72 70H78L79 61Z" />
              <path transform="translate(239)" d="M14 1H33V13H50V29H33V41H49V89H20V96H2V41H14ZM20 56V73H32V56ZM53 1H72L73 26 101 22 104 39 75 43 78 55 87 42 101 50Q94 63 85 72L89 78 93 66 106 76 100 94 94 99H84L72 86 55 99 45 85 65 71Q59 60 56 46L49 47 46 31 54 29ZM74 6 88 0 101 16 86 22Z" />
            </>
          ) : (
            <path d="M0 0H35L43 8V33L36 40 44 47V76L36 84H0ZM16 14V34H26V14ZM16 49V70H27V49ZM59 0H86L97 84H79L77 67H66L64 84H48ZM68 52H76L72 13ZM96 0H140V16H127V84H109V16H96ZM144 0H188V16H175V84H157V16H144ZM194 0H212V68H232V84H194ZM238 0H278V16H256V32H275V48H256V68H278V84H238ZM292 0H320L328 8V28H311V15H301V32L328 45V76L320 84H292L284 76V54H301V69H311V54L284 41V8ZM336 0H354V32H364V0H382V84H364V49H354V84H336ZM390 0H408V84H390ZM417 0H452L460 8V47L452 55H435V84H417ZM435 15V40H443V15Z" transform="translate(9 0)" />
          )}
        </g>
      </svg>
      <span className="signet" aria-hidden="true">
        {chinese ? 'BATTLESHIP' : <svg viewBox="-12 -12 24 24" fill="currentColor"><path d={star}/></svg>}
      </span>
    </h1>
  )
}

export function CompassRose() {
  return (
    <svg className="compass" viewBox="-100 -100 200 200" aria-hidden="true" stroke="currentColor" fill="none">
      <circle r="69"/><circle r="63" strokeWidth="6" strokeDasharray="1 4.498"/>
      <circle r="56"/><circle r="37" strokeDasharray="2 4"/>
      {['N','E','S','W'].map((label, index) => (
        <g key={label} transform={`rotate(${index * 90})`}>
          <path d="M-9-10 0-74 9-10 49-49 10-9 0 0Z"/>
          <path fill="currentColor" d="M-9-10 0-74V0ZM0 0 49-49 10-9Z"/>
          <text y="-80" textAnchor="middle" fontSize="14" stroke="none" fill="currentColor"
            transform={`rotate(${-index * 90} 0 -85)`}>{label}</text>
        </g>
      ))}
    </svg>
  )
}

export function FleetIcon({ type }: { type: 'solo' | 'host' | 'join' }) {
  return (
    <svg viewBox="0 0 40 36" fill="currentColor" aria-hidden="true" className="fleet-icon">
      {type === 'solo' ? (
        <>
          <path d="M1 18H39L33 27H6ZM5 16V12H11V9H14V5H17V9H21V13H25L28 11H32V16Z" />
          <path d="M16 6V1M12 4h8M30 13l8-3M4 31q4-3 8 0t8 0 8 0 8 0" fill="none" stroke="currentColor" strokeWidth="2.4"/>
        </>
      ) : type === 'host' ? (
        <>
          <path d="M3 3 17 0 22 2 16 12 10 12ZM37 3 25 0 19 11 24 13 30 12Z" />
          <path d="M2 2 30 34M38 2 10 34" stroke="currentColor" strokeWidth="3"/>
        </>
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="20" cy="18" r="15"/><circle cx="20" cy="18" r="9" opacity=".65"/>
          <path d="M20 18 33 5M20 0v5M20 31v5M2 18h5M33 18h5"/>
          <path d="M20 18V3A15 15 0 0 1 31 8Z" fill="currentColor" opacity=".4"/>
          <circle cx="20" cy="18" r="1.5"/><circle cx="13" cy="24" r="1.5"/>
        </g>
      )}
    </svg>
  )
}
