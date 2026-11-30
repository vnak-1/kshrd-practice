import { useLayoutEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { UpdateToast } from './components/UpdateToast'
import { mistakeIds } from './lib/progress'
import { useAppState } from './lib/store'
import { Home } from './pages/Home'
import { Essay } from './pages/Essay'
import { EssayWrite } from './pages/EssayWrite'
import { Learn } from './pages/Learn'
import { LearnSection } from './pages/LearnSection'
import { Mistakes } from './pages/Mistakes'
import { MockStart } from './pages/MockStart'
import { More } from './pages/More'
import { Practice } from './pages/Practice'
import { Review } from './pages/Review'
import { Session } from './pages/Session'
import { StartSet } from './pages/StartSet'

/** Pages that show the bottom tab bar. Every other page shows one big
 *  action button at the bottom instead. Never both: they share that space. */
const NAV_PATHS = new Set(['/', '/practice', '/mistakes', '/more'])

function Shell() {
  const location = useLocation()
  const state = useAppState()
  const onNavPage = NAV_PATHS.has(location.pathname)

  // Every page starts at the top.
  //
  // Found on 30 Nov 2026: tapping a tile at the BOTTOM of a long list, such
  // as "Write an essay" at the end of Practice, landed you partway down the
  // next page, or on blank space past its end. The scroll was already here
  // and was already running, in a plain useEffect; the browser then put the
  // old position back, because a useEffect runs AFTER the browser has
  // painted and settled the new page. useLayoutEffect runs before that
  // paint, so the page is never shown anywhere but the top.
  //
  // Measured, not guessed: coming from the foot of Practice, a useEffect
  // left the next page at 1331px, a requestAnimationFrame at 267px (the
  // most the shorter page allows), and useLayoutEffect at 0.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="app">
      <main className={`page ${onNavPage ? 'with-nav' : 'with-action'}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/start/:topic" element={<StartSet />} />
          <Route path="/learn/:topic" element={<Learn />} />
          <Route path="/learn/:topic/:sectionId" element={<LearnSection />} />
          <Route path="/mock" element={<MockStart />} />
          <Route path="/essay" element={<Essay />} />
          <Route path="/essay/write" element={<EssayWrite />} />
          <Route path="/session" element={<Session />} />
          <Route path="/review" element={<Review />} />
          <Route path="/mistakes" element={<Mistakes />} />
          <Route path="/more" element={<More />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {onNavPage ? <BottomNav mistakeCount={mistakeIds(state).length} /> : null}
      <UpdateToast />
    </div>
  )
}

export default function App() {
  // HashRouter, so GitHub Pages needs no server rules for deep links.
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
