import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/cinzel/latin-400.css'
import '@fontsource/cormorant-garamond/latin-400-italic.css'
import './style.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
)
