import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { Heart, Minus, Plus, RotateCcw, RotateCw, Scan } from 'lucide-react'
import { useJourney } from '../journey'
import { HeartReveal } from './HeartReveal'
import { StillScene } from '../components/StillScene'
import type { Action } from '../components/CameraController'
import type { Part } from '../components/models'
import './explorer.css'

const AnatomyScene = lazy(() => import('../components/AnatomyScene'))

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function needsStills() {
  try {
    const test = document.createElement('canvas').getContext('webgl2')
    test?.getExtension('WEBGL_lose_context')?.loseContext()
    return !test
  } catch {
    return true
  }
}

const facts = {
  Brain: 'Memories live here. Which moment together comes to mind?',
  Lungs: 'Take a slow breath. Think of someone who takes yours away.',
  Hand: 'Imagine a familiar hand finding yours in a crowd.',
}
const commands = [
  ['left', 'Rotate left', RotateCcw],
  ['out', 'Zoom out', Minus],
  ['reset', 'Reset view', Scan],
  ['in', 'Zoom in', Plus],
  ['right', 'Rotate right', RotateCw],
] as const
const parts: Part[] = ['Heart', 'Brain', 'Lungs', 'Hand']

export default function BodyExplorer() {
  const { stage, go } = useJourney()
  const action = useRef<((command: Action) => void) | null>(null)
  const labels = useRef<Partial<Record<Part, HTMLButtonElement>>>({})
  const [part, setPart] = useState<Exclude<Part, 'Heart'> | null>(null)
  const [fallback, setFallback] = useState(needsStills)
  const [ready, setReady] = useState(false)
  const onFail = useCallback(() => setFallback(true), [])
  const onReady = useCallback(() => setReady(true), [])
  const exploring = stage === 'explore'
  return (
    <section className="explorer">
      {exploring && (
        <div className="explore-title">
          <h1>
            Explore your body. <em>Find your heart.</em>
          </h1>
          <p aria-live="polite">
            {part
              ? facts[part]
              : fallback
                ? 'Select a label to explore'
                : 'Drag to rotate · Scroll or pinch to zoom'}
          </p>
        </div>
      )}
      {!exploring && <HeartReveal />}
      <div className={fallback ? 'surface still-mode' : 'surface'}>
        {fallback ? (
          <StillScene />
        ) : (
          <SceneBoundary onFail={onFail}>
            <Suspense
              fallback={
                <div className="loading" role="status">
                  Preparing your universe…
                </div>
              }
            >
              <AnatomyScene action={action} labels={labels} onFail={onFail} onReady={onReady} />
            </Suspense>
          </SceneBoundary>
        )}
        {exploring &&
          parts.map((name) => (
            <button
              ref={(node) => {
                if (node) labels.current[name] = node
                else delete labels.current[name]
              }}
              key={name + String(fallback)}
              className={'marker marker-' + name}
              aria-pressed={name === 'Heart' ? undefined : part === name}
              onClick={() => (name === 'Heart' ? go('zoom') : setPart(part === name ? null : name))}
            >
              {name === 'Heart' && <Heart size={16} fill="currentColor" />}
              {name}
            </button>
          ))}
      </div>
      {exploring && fallback && (
        <p role="status" className="still-note">
          3D unavailable · Showing a 2D view
        </p>
      )}
      {exploring && ready && !fallback && (
        <div className="tools" role="group" aria-label="View controls">
          {commands.map(([key, label, Icon]) => (
            <button
              key={key}
              aria-label={label}
              title={label}
              onClick={() => {
                action.current?.(key)
                if (key === 'reset') setPart(null)
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
