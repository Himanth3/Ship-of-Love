import { AnimatePresence } from 'framer-motion'
import { useEffect } from 'react'
import { JourneyContext, useJourneyState } from './journey'
import { Header, Footer } from './components/Frame'
import { ParticleField } from './components/ParticleField'
import { CinematicTransition } from './components/CinematicTransition'
import { Welcome } from './pages/Welcome'
import { UserDetails } from './pages/UserDetails'
import { FinalScreen } from './pages/FinalScreen'
import BodyExplorer from './pages/BodyExplorer'

export function App() {
  const journey = useJourneyState()
  const { stage } = journey
  const intro = stage === 'welcome' || stage === 'details'
  const warm = stage === 'zoom' || stage === 'reveal' || stage === 'final'
  const screen = intro || stage === 'final' ? stage : 'anatomy'
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])
  return (
    <JourneyContext.Provider value={journey}>
      <div className={'experience ' + stage}>
        <div className="cosmos" aria-hidden="true">
          <div className="illustration">
            <div className="beat" />
          </div>
          <ParticleField warm={warm} />
        </div>
        <Header />
        <main>
          <AnimatePresence mode="wait" initial={false}>
            <CinematicTransition key={screen}>
              {/* Keep the outgoing screen on its previous stage while it fades out. */}
              <JourneyContext.Provider value={journey}>
                {stage === 'welcome' ? (
                  <Welcome />
                ) : stage === 'details' ? (
                  <UserDetails />
                ) : stage === 'final' ? (
                  <FinalScreen />
                ) : (
                  <BodyExplorer />
                )}
              </JourneyContext.Provider>
            </CinematicTransition>
          </AnimatePresence>
        </main>
        <Footer />
      </div>
    </JourneyContext.Provider>
  )
}
