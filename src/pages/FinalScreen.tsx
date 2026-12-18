import { RotateCcw, Share2 } from 'lucide-react'
import { useState } from 'react'
import { useJourney } from '../journey'
import './final.css'

export function FinalScreen() {
  const { details, restart } = useJourney()
  const [result, setResult] = useState<'idle' | 'copied' | 'manual'>('idle')
  const url = new URL(import.meta.env.BASE_URL, location.href).href
  async function share() {
    setResult('idle')
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Ship of You — Love Edition', url })
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setResult('copied')
    } catch {
      setResult('manual')
    }
  }

  return (
    <section className="closing">
      <div className="eyebrow">
        <span />
        Love Edition
        <span />
      </div>
      <div className="portrait">
        <i />
        <i />
        <i />
        <div>
          <img src={details.photo} alt="Someone special" className="heart-mask" />
        </div>
      </div>
      <h1 className={details.name.length + details.partner.length > 28 ? 'long' : ''}>
        <bdi>{details.name}</bdi> <em>&amp;</em> <bdi>{details.partner || 'Someone special'}</bdi>
      </h1>
      <p>Among billions of people, your heart chose someone special. ❤️</p>
      <div className="actions">
        <button className="glass-control" onClick={restart}>
          <RotateCcw />
          Replay
        </button>
        <button className="primary" onClick={share}>
          <Share2 />
          Share
        </button>
      </div>
      <div className="share-result" role="status">
        {result === 'manual' ? (
          <label>
            Copy this link
            <input aria-label="Journey link" readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
        ) : result === 'copied' ? (
          'Journey link copied'
        ) : (
          'Only the journey link is shared.'
        )}
      </div>
    </section>
  )
}
