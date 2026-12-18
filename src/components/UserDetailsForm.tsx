import { ArrowRight, CalendarDays, Heart, ImagePlus, LockKeyhole, User } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ageOn, localDate, useJourney } from '../journey'

const fileTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/avif']
type Errors = Partial<Record<'name' | 'birth' | 'photo', string>>

export function UserDetailsForm() {
  const { details, update, go } = useJourney()
  const [errors, setErrors] = useState<Errors>({})
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const pending = useRef(0)
  const latest = useRef(details)
  latest.current = details
  const today = new Date()
  const age = ageOn(details.birth, today)
  useEffect(
    () => () => {
      ++pending.current
    },
    [],
  )

  function change(field: keyof typeof details, value: string) {
    update({ ...latest.current, [field]: value })
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  async function choose(file?: File) {
    if (!file) return
    const ticket = ++pending.current
    setLoading(true)
    setErrors((prev) => ({ ...prev, photo: undefined }))
    let url = ''
    try {
      if (!fileTypes.includes(file.type)) throw Error('Use a JPG, PNG, WebP or AVIF photo.')
      if (file.size > 20 * 1024 * 1024) throw Error('Choose a photo smaller than 20 MB.')
      url = URL.createObjectURL(file)
      const image = new Image()
      image.src = url
      await image.decode()
      if (pending.current !== ticket) return
      change('photo', url)
      url = ''
    } catch (error) {
      if (pending.current === ticket) {
        const photo =
          error instanceof Error && !url ? error.message : 'Unable to read this photo. Try another one.'
        setErrors((prev) => ({ ...prev, photo }))
      }
    } finally {
      if (url) URL.revokeObjectURL(url)
      if (pending.current === ticket) setLoading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next: Errors = {}
    if (!details.name.trim()) next.name = 'Enter your name.'
    if (age === null || age > 130) next.birth = 'Use a valid birth date within the past 130 years.'
    if (!details.photo) next.photo = 'Choose a photo of someone special.'
    setErrors(next)
    const invalid = Object.keys(next)[0]
    if (invalid) {
      event.currentTarget.querySelector<HTMLInputElement>('#' + invalid)?.focus()
      return
    }
    if (loading) return
    update({ ...details, name: details.name.trim(), partner: details.partner.trim() })
    go('explore')
  }

  return (
    <form noValidate autoComplete="off" onSubmit={submit}>
      <div className="field">
        <label htmlFor="name">Your name</label>
        <div className="input-wrap">
          <User />
          <input
            id="name"
            value={details.name}
            placeholder="Enter your name"
            required
            maxLength={48}
            onChange={(e) => change('name', e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby="name-error"
          />
        </div>
        <span role="alert" id="name-error">
          {errors.name}
        </span>
      </div>
      <div className="field">
        <label htmlFor="birth">Date of birth {age !== null && age <= 130 && <em>Age {age}</em>}</label>
        <div className="input-wrap">
          <CalendarDays />
          <input
            id="birth"
            type="date"
            max={localDate(today)}
            required
            value={details.birth}
            onChange={(e) => change('birth', e.target.value)}
            aria-invalid={!!errors.birth}
            aria-describedby="birth-error"
          />
        </div>
        <span role="alert" id="birth-error">
          {errors.birth}
        </span>
      </div>
      <div className="field">
        <label htmlFor="partner">
          Partner’s name <span>(optional)</span>
        </label>
        <div className="input-wrap">
          <Heart />
          <input
            id="partner"
            placeholder="Someone special"
            value={details.partner}
            maxLength={48}
            onChange={(e) => change('partner', e.target.value)}
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor="photo">Partner’s photo</label>
        <div
          className={'upload' + (dragging ? ' dragging' : '')}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void choose(e.dataTransfer.files[0])
          }}
        >
          {details.photo ? <img src={details.photo} alt="Photo preview" /> : <ImagePlus />}
          <div>
            <strong>
              {loading ? 'Reading photo…' : details.photo ? 'Change photo' : 'Choose a photo'}
            </strong>
            <small>JPG, PNG, WebP or AVIF · Up to 20 MB</small>
          </div>
          <input
            type="file"
            id="photo"
            required={!details.photo}
            accept={fileTypes.join(',')}
            aria-invalid={!!errors.photo}
            aria-describedby="photo-error"
            onChange={(e) => {
              void choose(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        <span role="alert" id="photo-error">
          {errors.photo}
        </span>
      </div>
      <button className="primary" disabled={loading}>
        Continue <ArrowRight />
      </button>
      <p className="notice">
        <LockKeyhole size={13} /> Your details and photo stay on this device.
      </p>
    </form>
  )
}
