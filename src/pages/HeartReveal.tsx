import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useJourney } from '../journey'

export function HeartReveal() {
  const { details, stage, go } = useJourney()
  const revealed = stage === 'reveal'
  const reduced = useReducedMotion()
  const duration = reduced ? 0.1 : 0.65
  return (
    <>
      <div className="reveal-title" aria-live="polite" aria-atomic="true">
        <AnimatePresence mode="wait">
          <motion.h1
            key={revealed ? 'name' : 'message'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration }}
          >
            {!revealed ? (
              'Your heart has a special place for someone...'
            ) : details.partner ? (
              <>
                That someone is{' '}
                <strong className={details.partner.length > 22 ? 'long-name' : ''}>
                  <bdi>{details.partner}</bdi>
                </strong>{' '}
                ❤️
              </>
            ) : (
              'That someone is the one you love. ❤️'
            )}
          </motion.h1>
        </AnimatePresence>
      </div>
      {revealed && (
        <motion.div
          className="reveal-next"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration, delay: reduced ? 0 : 1.45 }}
        >
          <button className="primary" onClick={() => go('final')}>
            Continue <ArrowRight />
          </button>
        </motion.div>
      )}
    </>
  )
}
