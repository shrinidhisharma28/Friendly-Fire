import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Cat,
  Dog,
  Rabbit,
  Bird,
  Snail,
  Turtle,
  Ghost,
  Bot,
  Fish,
  Squirrel,
  Panda,
  Origami,
  ChevronLeft,
  X,
  UsersRound,
  ArrowUpRight,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { games, colors, type Id } from '@ff/shared'
import { useStore, prefs, api } from './state'
export const avatars = [
  Cat,
  Bot,
  Ghost,
  Rabbit,
  Dog,
  Bird,
  Fish,
  Turtle,
  Panda,
  Snail,
  Squirrel,
  Origami,
]
export function Avatar({ i, size = 38 }: { i: number; size?: number }) {
  const Icon = avatars[i],
    color = colors[i % colors.length]
  return (
    <span className="avatar" style={{ width: size, height: size, background: color + '22', color }}>
      <Icon size={size * 0.6} />
    </span>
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
  const cols = n < 4 ? 2 : 4,
    rows = n < 4 ? 2 : 3,
    k = n < 4 ? n : n - 4
  return (
    <div className="art">
      <div
        style={{
          backgroundImage: 'url(/' + (n < 4 ? 'featured' : 'arcade') + '.webp)',
          backgroundSize: cols * 100 + '% ' + rows * 100 + '%',
          backgroundPosition:
            ((k % cols) / (cols - 1)) * 100 +
            '% ' +
            (Math.floor(k / cols) / (rows - 1)) * 100 +
            '%',
        }}
      />
    </div>
  )
}
export const count = (id: Id) =>
  games[id].max === 2 ? '2 players' : '2–' + games[id].max + ' players'
export function Card({ id, featured = false }: { id: Id; featured?: boolean }) {
  const g = games[id]
  return (
    <Link to={'/game/' + id} className="gamecard">
      <Art n={g.image} />
      <div className="cardinfo">
        <div className="flex items-center justify-between">
          <h3>{g.name}</h3>
          <ArrowUpRight size={19} />
        </div>
        {!featured && <p>{g.summary}</p>}
        <small>
          <UsersRound size={15} />
          {count(id)}
        </small>
      </div>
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
    <dialog ref={ref} className="panel" onCancel={close}>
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
    <div className="skeleton" role="status" aria-label="Loading" />
  )
}
