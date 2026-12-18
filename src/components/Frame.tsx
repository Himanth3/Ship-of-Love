import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CircleHelp, Maximize, Minimize, ShieldCheck, X } from 'lucide-react'
import { useJourney } from '../journey'
import { AudioController } from './AudioController'

function Fullscreen() {
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [supported, setSupported] = useState(document.fullscreenEnabled)
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  if (!supported) return null
  return (
    <button
      className="glass-control icon-control"
      aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
      onClick={() =>
        (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() =>
          setSupported(false),
        )
      }
    >
      {full ? <Minimize /> : <Maximize />}
    </button>
  )
}

export function Header() {
  const { stage, go, restart } = useJourney()
  const back = stage === 'details' || stage === 'explore'
  return (
    <header className="frame">
      {back ? (
        <button
          className="glass-control back"
          onClick={() => (stage === 'details' ? restart() : go('details'))}
        >
          <ArrowLeft size={17} /> Back
        </button>
      ) : (
        <div className="brand">
          <img src="./heart.svg" alt="" width={38} height={38} />
          <span>Ship of You</span>
        </div>
      )}
      <div className="flex items-center gap-3">
        <AudioController />
        <Fullscreen />
      </div>
    </header>
  )
}

export function Footer() {
  const [privacy, setPrivacy] = useState(false)
  const modal = useRef<HTMLDialogElement>(null)
  const { stage } = useJourney()
  const index = ['welcome', 'details', 'explore', 'reveal', 'final'].indexOf(
    stage === 'zoom' ? 'reveal' : stage,
  )
  function show(privateInfo: boolean) {
    setPrivacy(privateInfo)
    modal.current?.showModal()
  }
  return (
    <footer className="frame">
      <button className="text-link" onClick={() => show(true)}>
        <ShieldCheck /> Privacy
      </button>
      <div className="steps" role="img" aria-label={`Step ${index + 1} of 5`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <i className={i === index ? 'now' : i < index ? 'past' : ''} key={i} />
        ))}
      </div>
      <button className="text-link" onClick={() => show(false)}>
        <CircleHelp /> About
      </button>
      <dialog
        ref={modal}
        aria-labelledby="modal-title"
        className="panel"
        onClick={(event) => {
          if (event.target === modal.current) modal.current.close()
        }}
      >
        <div className="modal-body">
          <button
            className="glass-control icon-control close"
            aria-label="Close"
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
          <h2 id="modal-title">{privacy ? 'Your privacy' : 'Ship of You'}</h2>
          {privacy ? (
            <>
              <p>
                Your names, birth date and photo stay in this tab. We use them to personalize the journey
                and calculate your age. We don’t upload them or save them in browser storage.
              </p>
              <p>
                Replay or refresh to clear your details. Sharing sends only a link to the start of the
                experience.
              </p>
            </>
          ) : (
            <>
              <p>
                A little love story set inside the human body. Choose a photo, explore your silhouette
                and select the glowing heart to find someone special.
              </p>
              <p>
                Drag to orbit and pinch or scroll to zoom. You can also use the on-screen controls or
                navigate with Tab and Enter.
              </p>
              <p>
                This is a romantic visualization for fun. The anatomy and heartbeat are artistic
                interpretations.
              </p>
            </>
          )}
        </div>
      </dialog>
    </footer>
  )
}
