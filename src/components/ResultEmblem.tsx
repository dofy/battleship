const star = 'M0 -12 3 -4 12 -4 5 2 7 11 0 6 -7 11 -5 2 -12 -4 -3 -4Z'
const anchor = 'M-5 -23a12 12 0 1 1 10 0v7h16v8H5v40Q22 28 30 14l-9 -2 20 -12 -1 24 -6 -5Q25 36 0 48Q-25 36 -34 19l-6 5 -1 -24 20 12 -9 2Q-22 28 -5 32V-8h-16v-8h16ZM-5 -34a5 5 0 1 0 10 0 5 5 0 1 0 -10 0'
const crack = '8 -83 -8 -36 2 -27 -12 -1 7 -7 -6 16 4 28 -18 84'

// The two halves share the same fracture line. Keep the gradients in the
// emblem so both the intact and broken versions scale with the dialog.
export default function ResultEmblem({ win }: { win: boolean }) {
  return (
    <svg className="result-emblem" viewBox="-230 -113 460 226" aria-hidden="true">
      <defs>
        <linearGradient id="award-metal" x2=".18" y2="1">
          <stop stopColor={win ? '#fffad4' : '#ebf5ff'} />
          <stop offset=".32" stopColor={win ? '#e7a03f' : '#8b99ac'} />
          <stop offset=".5" stopColor={win ? '#fff1a7' : '#d2deeb'} />
          <stop offset=".79" stopColor={win ? '#ac6021' : '#46566b'} />
          <stop offset="1" stopColor={win ? '#ffd986' : '#a5b4ca'} />
        </linearGradient>
        <linearGradient id="award-face" x2="0" y2="1">
          <stop stopColor={win ? '#284561' : '#393e4c'}/>
          <stop offset=".7" stopColor="#071324"/>
          <stop offset="1" stopColor={win ? '#19364b' : '#391e21'}/>
        </linearGradient>
        <g id="award-seal">
          <circle r="71" fill="url(#award-metal)" stroke="#0c0d13" strokeWidth="3"/>
          <circle r="66" fill="none" stroke="#140f0a" strokeOpacity=".66" strokeWidth="2"/>
          <circle r="61" fill="url(#award-face)" stroke="currentColor" strokeWidth="1.6"/>
          <circle r="56" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="1 5.28" opacity=".85"/>
          <path d="M0 -53 11 -12 38 -38 17 -9 52 0 15 9 37 37 8 15 0 53 -8 15 -37 37 -15 9 -52 0 -17 -9 -38 -38 -11 -12Z" fill="currentColor" opacity=".12"/>
          <path d={anchor} fill="#020817" transform="translate(0 3)" stroke="#020817" strokeWidth="3" />
          <path d={anchor} fill="url(#award-metal)" stroke="currentColor" strokeWidth="1.3" fillRule="evenodd"/>
        </g>
        <clipPath id="award-left"><polygon points={`-90 -83 ${crack} -90 84`} /></clipPath>
        <clipPath id="award-right"><polygon points={`90 -83 ${crack} 90 84`} /></clipPath>
      </defs>

      {[-1, 1].map(side => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g className="award-wing">
            <path d="M26 24 87 105 49 93 32 111 1 51Z" fill={win ? '#a32128' : '#521620'} stroke="#260e18" strokeWidth="3"/>
            <path d="M31 38 77 101M12 57 36 104" stroke="currentColor" strokeWidth="3" opacity=".8" />
            <path d="M54 -43 222 -59 193 -24 60 -12Z M61 -9 188 -20 157 10 58 16Z M60 20 150 16 121 39 53 43Z"
              fill="url(#award-metal)" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M75 -29 215 -55 191 -25ZM79 4 183 -17 156 9ZM66 33 144 18 120 38Z" fill="#19121c" opacity=".3" />
            <path d="M79 -42 219 -56M81 -9 184 -18M83 20 146 17" stroke="#fffbe2" opacity=".85" strokeWidth="2"/>
          </g>
          {win && (
            <g fill="url(#award-metal)" stroke="#4a2b16" strokeWidth="1">
              <path d="M9 77Q83 65 87 -15Q95 67 9 82Z" />
              {[0, 15, 30, 45, 60, 75].map(angle => (
                <path key={angle} transform={`rotate(${angle})`} d="M82 -4Q78 -20 92 -39Q96 -18 82 -4ZM86 0Q92 -23 111 -25Q105 -7 86 0Z" />
              ))}
            </g>
          )}
        </g>
      ))}

      {win ? (
        <>
          <use href="#award-seal" />
          {[-2, -1, 0, 1, 2].map(i => (
            <path key={i} className="award-star" fill="url(#award-metal)" stroke="#fff1bf"
              d={star} transform={`translate(${i * 35},${-91 + i * i * 6}) scale(${1.32 - Math.abs(i) * .29})`} />
          ))}
        </>
      ) : (
        <>
          <path d="M8 -68 -8 -36 2 -27 -12 -1 7 -7 -6 16 4 28 -12 70" fill="none" stroke="#f84e30" strokeWidth="3" className="award-scar"/>
          <g className="award-port"><use href="#award-seal" clipPath="url(#award-left)" /></g>
          <g className="award-starboard"><use href="#award-seal" clipPath="url(#award-right)" /></g>
        </>
      )}
    </svg>
  )
}
