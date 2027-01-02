import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, X, UsersRound, Volume2, VolumeX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { games, type Id } from '@ff/shared'
import { useStore, prefs, api } from './state'
import atlas from './animals.json'
export const avatars = atlas.frames
export function Avatar({ i, size = 38 }: { i: number; size?: number | string }) {
  const { x, y, w, h } = avatars[i] ?? avatars[0]
  return (
    <span
      aria-hidden="true"
      className="avatar"
      style={{
        width: size,
        height: size,
        backgroundImage: 'url(/jungle/animals.webp)',
        backgroundSize: (atlas.width / w) * 100 + '% ' + (atlas.height / h) * 100 + '%',
        backgroundPosition:
          (x / (atlas.width - w)) * 100 + '% ' + (y / (atlas.height - h)) * 100 + '%',
      }}
    />
  )
}
export function Sound() {
  const sound = useStore((s) => s.sound)
  return (
    <button
      className="icon"
      aria-label={sound ? 'Mute sounds' : 'Enable sounds'}
      onClick={() => prefs({ sound: !sound })}
    >
      {sound ? <Volume2 /> : <VolumeX />}
    </button>
  )
}
export function Art({ n }: { n: number }) {
  if (n === games.hang.image || n === games.reaction.image) {
    return (
      <div className="art specialArt" aria-hidden="true">
        <div className={n === games.hang.image ? 'hunter' : 'buzzer'} />
      </div>
    )
  }
  // The artwork follows registry order rather than the legacy image numbers.
  const slot = [0, 6, 13, 8, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 14, 15, 16, 17][n]
  const index = slot % 6
  return (
    <div className="art" aria-hidden="true">
      <div
        style={{
          backgroundImage: 'url(/jungle/games' + Math.floor(slot / 6) + '.webp)',
          backgroundPosition: (index % 3) * 50 + '% ' + (index > 2 ? 100 : 0) + '%',
        }}
      />
    </div>
  )
}
export const count = (id: Id) =>
  games[id].max === 2 ? '2 players' : '2–' + games[id].max + ' players'
export function Card({ id }: { id: Id }) {
  const g = games[id]
  return (
    <Link to={'/game/' + id} className="gamecard">
      <Art n={g.image} />
      <div className="cardinfo">
        <h3>{g.name}</h3>
        <small>
          <UsersRound size={15} />
          {count(id)}
        </small>
      </div>
      <p>{g.summary}</p>
    </Link>
  )
}
export function Back({
  to = '/lobby',
  children = 'Back to lobby',
}: {
  to?: string
  children?: ReactNode
}) {
  return (
    <Link className="back" to={to}>
      <ChevronLeft size={17} />
      {children}
    </Link>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} className="panel" onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button className="icon" onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function useData<T>(path: string) {
  const [state, set] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    let live = true
    set({})
    api<T>(path)
      .then((data) => {
        if (live) set({ data })
      })
      .catch(() => {
        if (live) set({ error: 'Unable to load data. Please refresh.' })
      })
    return () => {
      live = false
    }
  }, [path])
  return state
}
export function Loading({ error }: { error?: string }) {
  return error ? (
    <p role="alert">{error}</p>
  ) : (
    <div className="skeleton center" role="status" aria-label="Loading">
      <img src="/jungle/crest.webp" alt="" width="64" />
    </div>
  )
}
