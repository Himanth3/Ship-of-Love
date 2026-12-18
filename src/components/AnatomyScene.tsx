import { useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { useReducedMotion } from 'framer-motion'
import { HumanBody } from './HumanBody'
import { CameraController, type CameraProps } from './CameraController'
import { AnatomicalHeart } from './AnatomicalHeart'
import { useModels } from './models'
import { useJourney } from '../journey'
import { HeartPhotoWindow } from './HeartPhotoWindow'

export default function AnatomyScene({
  action,
  labels,
  onFail,
  onReady,
}: Omit<CameraProps, 'reduced'> & {
  onFail: () => void
  onReady: () => void
}) {
  const models = useModels()
  const quiet = !!useReducedMotion()
  const progress = useRef(0)
  const { go, stage, details } = useJourney()
  useEffect(() => {
    if (models === 'fallback') onFail()
  }, [models, onFail])
  if (!models)
    return (
      <div className="loading" role="status">
        Gathering stardust…
      </div>
    )
  if (models === 'fallback') return null
  const explore = stage === 'explore'
  return (
    <Canvas
      className="viewer"
      camera={{ position: [0, 0, 3.48], fov: 32, near: 0.008, far: 24 }}
      dpr={[1, window.innerWidth < 740 ? 1.25 : 1.6]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onFail, { once: true })
        onReady()
      }}
    >
      <CameraController
        zoom={!explore}
        progress={progress}
        arrived={() => go('reveal')}
        action={action}
        labels={labels}
        reduced={quiet}
      />
      {stage !== 'reveal' && <HumanBody model={models.body} progress={progress} reduced={quiet} />}
      <AnatomicalHeart
        model={models.heart}
        reduced={quiet}
        progress={progress}
        onSelect={explore ? () => go('zoom') : undefined}
      >
        <HeartPhotoWindow
          source={details.photo}
          visible={stage === 'reveal'}
          reduced={quiet}
          onFail={onFail}
        />
      </AnatomicalHeart>
    </Canvas>
  )
}
