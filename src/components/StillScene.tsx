import { useEffect } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useJourney } from '../journey'

/** Transparent renders of the same two GLBs, for unavailable models or WebGL. */
export function StillScene() {
  const { stage, details, go } = useJourney()
  const quiet = useReducedMotion()
  useEffect(() => {
    if (stage !== 'zoom') return
    const id = setTimeout(() => go('reveal'), quiet ? 850 : 2600)
    return () => clearTimeout(id)
  }, [go, stage, quiet])
  return (
    <div className="stills">
      <img className="still-body" src="./silhouette.png" alt="Glowing human silhouette" />
      <div className="still-heart">
        <img className="size-full" src="./organ.png" alt="Anatomical heart" />
        {stage === 'reveal' && (
          <div className="still-photo">
            <img className="heart-mask" src={details.photo} alt="Someone special" />
          </div>
        )}
      </div>
      {stage === 'explore' && (
        <button
          className="still-hotspot"
          tabIndex={-1}
          aria-label="Select the glowing heart"
          onClick={() => go('zoom')}
        />
      )}
    </div>
  )
}
