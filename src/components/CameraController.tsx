import { useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { gsap } from 'gsap'
import { MathUtils, Vector3, Spherical } from 'three'
import { heartCenter, markers, type Part } from './models'

export type Action = 'in' | 'out' | 'left' | 'right' | 'reset'
export interface CameraProps {
  reduced: boolean
  action: RefObject<((command: Action) => void) | null>
  labels: RefObject<Partial<Record<Part, HTMLButtonElement>>>
}

const temp = new Vector3()
const markNames = Object.keys(markers) as Part[]

export function CameraController({
  action,
  labels,
  reduced,
  zoom,
  progress,
  arrived,
}: CameraProps & {
  zoom: boolean
  progress: RefObject<number>
  arrived: () => void
}) {
  const done = useRef(arrived)
  done.current = arrived
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const { camera, size } = useThree()
  const distance = Math.max(3.48, (2.1 * size.height) / size.width)
  useLayoutEffect(() => {
    if (zoom) return
    const orbit = controls.current!
    function change(command: Action) {
      if (command === 'reset') {
        camera.position.set(0, 0, distance)
        orbit.target.set(0, 0, 0)
      } else if (command === 'in' || command === 'out') {
        camera.position.multiplyScalar(command === 'in' ? 0.8 : 1.25)
      } else {
        camera.position.applyAxisAngle(
          new Vector3(0, 1, 0),
          ((command === 'left' ? -1 : 1) * Math.PI) / 8,
        )
      }
      orbit.update()
    }
    change('reset')
    action.current = change
    return () => {
      action.current = null
    }
  }, [action, camera, distance, zoom])

  const framing = useRef(0.394)
  framing.current = Math.max(0.394, (0.298 * size.height) / size.width)
  useLayoutEffect(() => {
    if (!zoom) return
    const start = new Spherical().setFromVector3(camera.position)
    const startRadius = start.radius
    const aim = new Vector3()
    const motion = { amount: 0 }
    const update = () => {
      const t = motion.amount
      progress.current = t
      aim.copy(heartCenter).multiplyScalar(1 - Math.pow(1 - t, 2))
      // Close the distance exponentially so the final approach doesn't accelerate.
      const radius = startRadius * Math.pow(framing.current / startRadius, t)
      const angle = Math.pow(1 - t, 3)
      camera.position.setFromSphericalCoords(
        radius,
        Math.PI / 2 + (start.phi - Math.PI / 2) * angle,
        start.theta * angle + (reduced ? 0 : 0.18 * Math.sin(t * Math.PI)),
      )
      camera.position.add(aim)
      camera.lookAt(aim)
    }
    if (reduced) {
      motion.amount = 1
      update()
      const timer = setTimeout(() => done.current(), 850)
      return () => clearTimeout(timer)
    }
    const tween = gsap.to(motion, {
      amount: 1,
      duration: 4.2,
      ease: 'power2.inOut',
      onUpdate: update,
      onComplete: () => {
        update()
        done.current()
      },
    })
    return () => {
      tween.kill()
    }
  }, [camera, progress, reduced, zoom])

  useFrame(() => {
    if (zoom) {
      if (progress.current >= 1) camera.position.z = heartCenter.z + framing.current
      return
    }
    camera.updateMatrixWorld()
    for (const part of markNames) {
      const tag = labels.current[part]
      if (!tag) continue
      temp.copy(markers[part]).project(camera)
      const left = part === 'Brain' || part === 'Lungs'
      const shift = Math.min(168, size.width * 0.3, size.height * 0.26)
      const x = ((temp.x + 1) * size.width) / 2
      const y = ((1 - temp.y) * size.height) / 2
      const anchor = MathUtils.clamp(x + (left ? -shift : shift), 47, size.width - 47)
      tag.style.left = anchor + 'px'
      tag.style.top = MathUtils.clamp(y, 23, size.height - 23) + 'px'
      tag.style.setProperty('--distance', Math.abs(x - anchor) + 'px')
      tag.style.visibility =
        (part !== 'Heart' && Math.abs(temp.y) > 1.06) || Math.abs(temp.x) > 1.02 ? 'hidden' : 'visible'
    }
  })
  return zoom ? null : (
    <OrbitControls
      ref={controls}
      enablePan={false}
      minDistance={1.45}
      maxDistance={distance * 1.4}
      enableDamping={!reduced}
      dampingFactor={0.105}
      minPolarAngle={1.23}
      maxPolarAngle={1.88}
      rotateSpeed={0.58}
      zoomSpeed={0.7}
    />
  )
}
