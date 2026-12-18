import { createContext, useContext, useEffect, useState } from 'react'

export type Stage = 'welcome' | 'details' | 'explore' | 'zoom' | 'reveal' | 'final'
export type Details = {
  name: string
  birth: string
  partner: string
  photo: string
}

export type Journey = {
  stage: Stage
  go: (stage: Stage) => void
  details: Details
  update: (value: Details) => void
  restart: () => void
}
export const JourneyContext = createContext<Journey | null>(null)
export function useJourney() {
  const context = useContext(JourneyContext)
  if (!context) throw new Error('Journey provider missing')
  return context
}

const blank = { name: '', birth: '', partner: '', photo: '' }
export function useJourneyState(): Journey {
  const [stage, go] = useState<Stage>('welcome')
  const [details, update] = useState(blank)
  const photo = details.photo
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo)
    },
    [photo],
  )
  function restart() {
    update(blank)
    go('welcome')
  }
  return { stage, go, details, update, restart }
}

export function localDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function ageOn(birth: string, today = new Date()) {
  const date = new Date(birth + 'T00:00:00')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth) || localDate(date) !== birth || date > today) return null
  const beforeBirthday = localDate(today).slice(5) < birth.slice(5)
  return today.getFullYear() - date.getFullYear() - Number(beforeBirthday)
}
