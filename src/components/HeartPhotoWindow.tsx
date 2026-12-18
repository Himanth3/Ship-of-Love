import { useEffect, useRef, useState } from 'react'
import { CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { gsap } from 'gsap'

function photoTexture(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const heart = new Path2D(
    'M512 899 C420 823 92 591 92 360 C92 115 359 47 512 235 C665 47 932 115 932 360 C932 591 604 823 512 899Z',
  )
  ctx.save()
  ctx.clip(heart)
  // Cover the 840 by 780 visible area, keeping the subject centered.
  const scale = Math.max(840 / image.naturalWidth, 780 / image.naturalHeight)
  const w = image.naturalWidth * scale,
    h = image.naturalHeight * scale
  ctx.fillStyle = '#3c1021'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.drawImage(image, 512 - w / 2, 509 - h / 2, w, h)
  ctx.restore()
  ctx.lineJoin = 'round'
  ctx.shadowColor = '#ff0d57'
  for (const [width, blur, color] of [
    [24, 64, '#fa104d'],
    [13, 32, '#ff688f'],
    [6, 14, '#fff5ec'],
  ] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.shadowBlur = blur
    ctx.stroke(heart)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function HeartPhotoWindow({
  source,
  visible,
  reduced,
  onFail,
}: {
  source: string
  visible: boolean
  reduced: boolean
  onFail: () => void
}) {
  const [texture, setTexture] = useState<CanvasTexture | null>(null)
  const plane = useRef<Mesh>(null)
  const ink = useRef<MeshBasicMaterial>(null)
  useEffect(() => {
    let alive = true
    let map: CanvasTexture | undefined
    const image = new Image()
    image.src = source
    image
      .decode()
      .then(() => {
        if (!alive) return
        map = photoTexture(image)
        setTexture(map)
      })
      .catch(() => {
        if (alive) onFail()
      })
    return () => {
      alive = false
      map?.dispose()
    }
  }, [source, onFail])

  useEffect(() => {
    if (!texture || !visible) return
    const mesh = plane.current!
    const opacity = ink.current!
    if (reduced) {
      opacity.opacity = 1
      mesh.scale.setScalar(1)
      return
    }
    const duration = 1.45
    const timeline = gsap.timeline()
    timeline
      .fromTo(mesh.scale, { x: 0.62, y: 0.62 }, { x: 1, y: 1, duration, ease: 'power3.out' })
      .fromTo(opacity, { opacity: 0 }, { opacity: 1, duration: duration * 0.8 }, 0)
    return () => {
      timeline.kill()
    }
  }, [texture, visible, reduced])
  if (!texture || !visible) return null
  return (
    <mesh ref={plane} renderOrder={5} position={[0, -0.0198, 0.052]}>
      <planeGeometry args={[0.09, 0.09]} />
      <meshBasicMaterial
        map={texture}
        ref={ink}
        transparent
        opacity={0}
        toneMapped={false}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  )
}
