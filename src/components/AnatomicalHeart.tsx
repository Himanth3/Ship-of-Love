import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Group, Points, PointsMaterial, SpriteMaterial } from 'three'
import { heartCenter } from './models'

// A small ring of embers sits in world space, so sparks pass the camera during the approach.
function Embers({
  texture,
  progress,
  reduced,
}: {
  texture: CanvasTexture
  progress: RefObject<number>
  reduced: boolean
}) {
  const cloud = useRef<Points>(null)
  const material = useRef<PointsMaterial>(null)
  const positions = useMemo(() => {
    const count = window.innerWidth < 760 ? 310 : 700
    const array = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 0.084 + Math.random() ** 1.6 * 0.28
      array[i * 3] = Math.cos(a) * r
      array[i * 3 + 1] = Math.sin(a) * r
      array[i * 3 + 2] = Math.random() * 0.55 - 0.26
    }
    return array
  }, [])
  useFrame(({ clock }) => {
    cloud.current!.rotation.z = reduced ? 0 : clock.elapsedTime * 0.048
    material.current!.opacity = progress.current * 0.8
  })
  return (
    <points ref={cloud}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={material}
        map={texture}
        transparent
        size={0.009}
        opacity={0}
        blending={AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  )
}

export function AnatomicalHeart({
  model,
  reduced,
  onSelect,
  progress,
  children,
}: {
  model: Group
  reduced: boolean
  progress: RefObject<number>
  onSelect?: () => void
  children?: ReactNode
}) {
  const root = useRef<Group>(null)
  const aura = useRef<SpriteMaterial>(null)
  const [hover, setHover] = useState(false)
  const glow = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#ff5577')
    gradient.addColorStop(0.28, '#fd0a48bc')
    gradient.addColorStop(0.61, '#c903373a')
    gradient.addColorStop(1, '#d3003000')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => glow.dispose(), [glow])
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime % 1.12) / 1.12
    const pulse = reduced
      ? 0
      : Math.exp(-(((t - 0.12) * 21) ** 2)) + 0.59 * Math.exp(-(((t - 0.32) * 16) ** 2))
    const near = progress.current
    root.current!.scale.setScalar(1 + (0.07 - near * 0.032) * pulse + (onSelect && hover ? 0.12 : 0))
    aura.current!.opacity = (onSelect && hover ? 1.25 : 0.9 - near * 0.81) + pulse * 0.13
  })
  return (
    <>
      <hemisphereLight args={['#ebebff', '#ff6a99', 0.65]} />
      <directionalLight position={[-2, 3, 2]} color="#ffeef4" intensity={3.3} />
      <directionalLight position={[3, 1, 1]} color="#ff2948" intensity={2.4} />
      <directionalLight position={[1, 2, -3]} color="#ff77b5" intensity={5.8} />
      <group position={heartCenter}>
        {!onSelect && <Embers texture={glow} reduced={reduced} progress={progress} />}
        <sprite scale={0.36} position={[0, 0, 0.068]}>
          <spriteMaterial
            ref={aura}
            map={glow}
            blending={AdditiveBlending}
            depthWrite={false}
            transparent
          />
        </sprite>
        <group ref={root}>
          <primitive object={model} />
          {children}
          {onSelect && (
            <mesh
              onPointerEnter={(event) => {
                setHover(true)
                ;(event.nativeEvent.target as HTMLCanvasElement).style.cursor = 'pointer'
              }}
              onPointerLeave={(event) => {
                setHover(false)
                ;(event.nativeEvent.target as HTMLCanvasElement).style.cursor = ''
              }}
              onClick={(event) => {
                if (event.delta < 6) {
                  ;(event.nativeEvent.target as HTMLCanvasElement).style.cursor = ''
                  onSelect()
                }
              }}
            >
              <sphereGeometry args={[0.09, 16, 16]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          )}
        </group>
      </group>
    </>
  )
}
