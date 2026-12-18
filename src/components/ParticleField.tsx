import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

/** A low-cost, layered canvas sky also works on devices without WebGL. */
export function ParticleField({ warm }: { warm: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const quiet = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const small = innerWidth < 820 || navigator.hardwareConcurrency <= 4
    const count = small ? 720 : 2450
    const sprites = ['#f8fbff', '#73b6ff', '#ff6599', '#fed499'].map((color) => {
      const stamp = document.createElement('canvas')
      stamp.width = stamp.height = 40
      const brush = stamp.getContext('2d')!
      const glow = brush.createRadialGradient(20, 20, 0, 20, 20, 20)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.1, color)
      glow.addColorStop(0.22, color + '6a')
      glow.addColorStop(0.46, color + '25')
      glow.addColorStop(1, color + '00')
      brush.fillStyle = glow
      brush.fillRect(0, 0, 40, 40)
      return stamp
    })
    const points = Array.from({ length: count }, () => {
      const z = Math.random() ** 4
      const type = Math.random()
      return {
        x: Math.random(),
        y: Math.random(),
        z,
        phase: Math.random() * 6.28,
        color: type < 0.08 ? 3 : type < (warm ? 0.8 : 0.26) ? 2 : type < 0.84 ? 1 : 0,
      }
    })
    let frame = 0,
      width = 0,
      height = 0,
      last = -100
    const paint = (now: number) => {
      ctx.clearRect(0, 0, width, height)
      const t = now * 0.001
      for (const p of points) {
        const x = (p.x * width + t * (1 + p.z * 5)) % width
        const y = height - ((p.y * height + t * (2 + p.z * 9)) % height)
        const size = 2.4 + p.z * (p.phase > 5.8 ? 19 : 8)
        ctx.globalAlpha = (0.34 + 0.21 * Math.sin(p.phase + t * (0.4 + p.z))) * (0.48 + 0.6 * p.z)
        ctx.drawImage(sprites[p.color], x - size / 2, y - size / 2, size, size)
      }
    }
    const draw = (now: number) => {
      if (now - last >= 1000 / (small ? 23 : 36)) {
        paint(now)
        last = now
      }
      frame = requestAnimationFrame(draw)
    }
    function resize() {
      const dpr = Math.min(devicePixelRatio, 1.5)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint(0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    if (!quiet) frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [quiet, warm])
  return (
    <canvas aria-hidden="true" className="absolute inset-0 size-full pointer-events-none" ref={ref} />
  )
}
