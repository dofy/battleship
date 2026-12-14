import { tr } from './lib/language'
import { lazy, Suspense, useEffect } from 'react'
import { bindGameAudio } from './lib/sound'
import { Crest } from './components/Insignia'
import { Navigate, Route, Routes } from 'react-router-dom'
import HomePage from './pages/HomePage'

const RoomPage = lazy(() => import('./pages/RoomPage'))

function RouteFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center ocean-stage text-zinc-100">
      <div className="space-y-3 text-center" role="status">
        <Crest />
        <p className="tracking-widest text-zinc-400">{tr('CHARTING COURSE…', '正在准备航线…')}</p>
      </div>
    </main>
  )
}

export default function App() {
  useEffect(bindGameAudio, [])
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/room/:id" element={<RoomPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
