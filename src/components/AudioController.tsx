import { useEffect, useRef, useState } from 'react'
import { useJourney } from '../journey'

function createSound() {
  const ctx = new AudioContext()
  const volume = ctx.createGain()
  volume.connect(ctx.destination)
  volume.gain.value = 0

  // Slow breathing chords from detuned pairs of sine waves.
  for (const [index, note] of [110, 164.81, 220.3, 277.18, 329.63, 493.88].entries()) {
    const voice = ctx.createOscillator()
    voice.frequency.value = note
    const amplitude = ctx.createGain()
    const depth = ctx.createGain()
    amplitude.gain.value = 0.043 / (1 + index * 0.6)
    depth.gain.value = amplitude.gain.value * 0.84
    const swell = ctx.createOscillator()
    swell.frequency.value = 0.048 + 0.022 * index
    swell.connect(depth).connect(amplitude.gain)
    voice.connect(amplitude).connect(volume)
    swell.start()
    voice.start()
  }
  function beat() {
    for (const delay of [0, 0.19]) {
      const at = ctx.currentTime + delay
      const hit = ctx.createOscillator()
      const gain = ctx.createGain()
      hit.frequency.setValueAtTime(delay ? 98 : 84, at)
      hit.frequency.exponentialRampToValueAtTime(43, at + 0.18)
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(delay ? 0.105 : 0.18, at + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.26)
      hit.connect(gain).connect(volume)
      hit.start(at)
      hit.stop(at + 0.28)
    }
  }
  return { ctx, volume, beat }
}

export function AudioController() {
  const sound = useRef<ReturnType<typeof createSound> | null>(null)
  const [on, setOn] = useState(false)
  const [failed, setFailed] = useState(false)
  const { stage } = useJourney()
  const heartbeat = ['explore', 'zoom', 'reveal', 'final'].includes(stage)
  useEffect(
    () => () => {
      void sound.current?.ctx.close()
      sound.current = null
    },
    [],
  )
  useEffect(() => {
    const audio = sound.current
    if (!audio) return
    audio.volume.gain.setTargetAtTime(on ? 1 : 0, audio.ctx.currentTime, on ? 0.42 : 0.055)
    if (!on) {
      const off = setTimeout(() => {
        void audio.ctx.suspend()
      }, 350)
      return () => clearTimeout(off)
    }
    if (on && heartbeat) {
      audio.beat()
      const timer = setInterval(audio.beat, 1120)
      return () => clearInterval(timer)
    }
  }, [on, heartbeat])
  async function toggle() {
    try {
      sound.current ??= createSound()
      await sound.current.ctx.resume()
      setOn(!on)
    } catch {
      setFailed(true)
    }
  }
  return (
    <button
      className="sound glass-control"
      onClick={toggle}
      disabled={failed}
      aria-pressed={on}
      aria-label="Sound"
    >
      <span className="wave" aria-hidden="true">
        {[6, 13, 20, 10, 16, 7].map((height, i) => (
          <i key={i} style={{ height, animationDelay: -i * 0.25 + 's' }} />
        ))}
      </span>
      {failed ? 'Unavailable' : on ? 'Sound on' : 'Sound off'}
    </button>
  )
}
