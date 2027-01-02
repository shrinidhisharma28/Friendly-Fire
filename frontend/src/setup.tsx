import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Plus, ChevronDown } from 'lucide-react'
import { defaults, games, type Id, type Settings } from '@ff/shared'
import { Avatar, avatars } from './common'
import { useStore, send } from './state'
export function AvatarPicker({ value, choose }: { value: number; choose: (i: number) => void }) {
  return (
    <>
      <div className="pickerPreview center" aria-live="polite">
        <Avatar i={value} size={54} />
        {avatars[value].name}
      </div>
      <div
        className="avatars"
        role="group"
        aria-label="Choose an animal"
        onKeyDown={(e) => {
          const cols = getComputedStyle(e.currentTarget).gridTemplateColumns.split(' ').length
          const step: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -cols,
            ArrowDown: cols,
          }
          if (!step[e.key]) return
          e.preventDefault()
          const next = (value + step[e.key] + avatars.length) % avatars.length
          choose(next)
          e.currentTarget.querySelectorAll('button')[next]?.focus()
        }}
      >
        {avatars.map((_, i) => (
          <button
            aria-label={avatars[i].name}
            title={avatars[i].name}
            tabIndex={i === value ? 0 : -1}
            aria-pressed={i === value}
            className={i === value ? 'chosen' : ''}
            type="button"
            key={i}
            onClick={() => choose(i)}
          >
            <Avatar i={i} size={44} />
          </button>
        ))}
      </div>
    </>
  )
}
export function option(k: string, v: string | number, id: Id) {
  if (k === 'clock')
    return [
      'Casual',
      'Bullet · 1 min',
      '',
      '',
      '',
      'Blitz · 5 min',
      '',
      '',
      '',
      '',
      'Rapid · 10 min',
    ][+v]
  if (k === 'size')
    return id === 'memory'
      ? ({ 16: '4 × 4', 24: '4 × 6', 36: '6 × 6' } as Record<number, string>)[+v]
      : v + ' × ' + v
  if (k === 'timer' || k === 'duration') return v ? v + ' sec' : 'Off'
  if (k === 'rounds' && ['ttt', 'four', 'hands'].includes(id))
    return v === 1 ? 'Single round' : 'Best of ' + v
  return String(v)
}
export function Setup({ id, edit = false, done }: { id: Id; edit?: boolean; done?: () => void }) {
  const { room, online } = useStore(),
    nav = useNavigate(),
    g = games[id]
  const [capacity, seat] = useState(edit ? room!.capacity : g.max),
    [settings, change] = useState<Settings>(edit ? room!.settings : defaults(id))
  const quick = id === 'quiz' && settings.category === 'Quick Mix'
  const [custom, setCustom] = useState({
    timer: quick ? 15 : settings.timer,
    difficulty: settings.difficulty,
  })
  const opts: Record<string, (string | number)[]> = {
    capacity: Array.from({ length: g.max - 1 }, (_, i) => i + 2),
    ...g.options,
  }
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (
          await send(edit ? 'update-room-settings' : 'create-room', {
            ...(edit ? {} : { game: id }),
            settings,
            capacity,
          })
        ) {
          if (edit) done?.()
          else nav('/room', { replace: true })
        }
      }}
    >
      {quick && <p className="preset">Quick Mix · Easy questions from five everyday topics</p>}
      <div className="settings">
        {Object.entries(opts).map(([key, a]) => (
          <label key={key}>
            {(
              {
                duration: 'Match time',
                timer:
                  id === 'quiz' ? 'Question time' : id === 'hands' ? 'Selection time' : 'Turn time',
                bonus: 'Bonus on six',
                repeats: 'Repeat digits',
                rounds: id === 'quiz' ? 'Questions' : 'Rounds',
              } as Record<string, string>
            )[key] || key}
            <span className="select">
              <select
                disabled={a.length === 1 || (quick && key === 'difficulty')}
                value={key === 'capacity' ? capacity : settings[key]}
                onChange={(e) => {
                  const v = a[e.target.selectedIndex]
                  if (key === 'capacity') seat(+v)
                  else if (id === 'quiz' && key === 'category' && v === 'Quick Mix') {
                    setCustom({ timer: settings.timer, difficulty: settings.difficulty })
                    change({ ...settings, category: v, timer: 8, difficulty: 'Easy' })
                  } else if (quick && key === 'category')
                    change({ ...settings, ...custom, category: v })
                  else change({ ...settings, [key]: v })
                }}
              >
                {a.map((v) => (
                  <option key={v} value={v}>
                    {option(key, v, id)}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} />
            </span>
          </label>
        ))}
      </div>
      <button className="btn" disabled={!online}>
        {edit ? <Check /> : <Plus />}
        {!online ? 'Connecting…' : edit ? 'Save settings' : 'Create Room'}
      </button>
    </form>
  )
}
