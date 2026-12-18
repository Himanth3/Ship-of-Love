import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'

export function CinematicTransition({ children }: { children: ReactNode }) {
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (document.activeElement === document.body) page.current?.focus({ preventScroll: true })
  }, [])
  const reduced = useReducedMotion()
  return (
    <motion.div
      ref={page}
      tabIndex={-1}
      className="scene outline-none"
      initial={{ opacity: 0, y: reduced ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : -6 }}
      transition={{ duration: reduced ? 0.1 : 0.44, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  )
}
