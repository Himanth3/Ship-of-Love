import { ArrowRight, Headphones } from 'lucide-react'
import { useJourney } from '../journey'

export function PulseLine() {
  return (
    <svg className="pulse-line" viewBox="0 0 340 44" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="pulse-ink">
          <stop stopColor="#ff3366" stopOpacity="0" />
          <stop offset=".38" stopColor="#ff517e" />
          <stop offset=".5" stopColor="#ffced9" />
          <stop offset=".62" stopColor="#ff517e" />
          <stop offset="1" stopColor="#ff3366" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        stroke="url(#pulse-ink)"
        strokeWidth="1.3"
        strokeLinejoin="round"
        strokeLinecap="round"
        d="M0 23H112l4-4 5 8 6-15 6 25 5-19 4 5h12c-8-13 9-19 16-7 7-12 24-6 16 7L170 38 154 23m32 0h12l4-5 5 19 6-25 6 15 5-8 4 4h112"
      />
    </svg>
  )
}

export function Welcome() {
  const { go } = useJourney()
  return (
    <section className="welcome">
      <div className="intro">
        <div className="eyebrow">
          <span />
          Love Edition
          <span />
        </div>
        <h1>
          SHIP <small>OF</small> YOU
        </h1>
        <PulseLine />
        <p>
          Your body is a universe.
          <br />
          Discover who lives in your heart.
        </p>
        <button className="primary" onClick={() => go('details')}>
          Start Journey <ArrowRight />
        </button>
        <div className="headphones">
          <Headphones size={16} strokeWidth={1.6} />
          Headphones recommended
        </div>
      </div>
    </section>
  )
}
