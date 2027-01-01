import { useEffect, useState } from 'react'
import { LockKeyhole, LockKeyholeOpen, Delete, CornerDownLeft } from 'lucide-react'
import { act } from './state'
import type { Props } from './games/types'
const tones = ['missed', 'near', 'right']
export function Puzzle({ b, i, v, r }: Props<'word' | 'lock' | 'hang'>) {
  const [value, set] = useState(''),
    lock = r.game === 'lock',
    hang = r.game === 'hang',
    p = b.progress[i]
  const disabled = p.done || !!v.winners || v.phase === 'Reveal'
  const key = (x: string) => {
    if (disabled) return
    if (x === 'Backspace') return set((v) => v.slice(0, -1))
    if (x === 'Enter') {
      if (value.length === b.length) {
        act({ value })
        set('')
      }
      return
    }
    x = x.toUpperCase()
    if (!(lock ? /^[0-9]$/ : /^[A-Z]$/).test(x)) return
    if (hang) {
      if (!b.rows.some((a) => a.value === x)) act({ value: x })
    } else set((v) => (v + x).slice(0, b.length))
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement).closest('input,textarea,select')
      )
        return
      if (e.key === 'Enter' && (e.target as HTMLElement).closest('button:not(.key)')) return
      if (e.key === 'Enter' || e.key === 'Backspace') e.preventDefault()
      key(e.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const digits = lock ? ['12345', '67890'] : ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
  const letters = new Map<string, number>()
  b.rows.forEach((row) =>
    row.value
      .split('')
      .forEach((c, j) => letters.set(c, Math.max(letters.get(c) ?? 0, row.marks[j]))),
  )
  return (
    <div className="stack puzzles">
      {hang ? (
        <>
          <strong>
            {b.category} · {p.lives} lives
          </strong>
          <svg
            viewBox="0 0 150 138"
            className="hang"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M12 130H136 M35 130V6H99V22 M35 40L68 6" />
            {p.lives < 6 && <circle cx="99" cy="36" r="14" />}
            {['M99 50V90', 'M99 60L78 76', 'M99 60L120 76', 'M99 90L81 116', 'M99 90L118 116']
              .slice(0, Math.max(0, 5 - p.lives))
              .map((d) => (
                <path key={d} d={d} />
              ))}
          </svg>
          <h2>{b.mask}</h2>
        </>
      ) : (
        <>
          {lock ? (
            <>
              <div className="center" key={b.rows.length}>
                {p.solved ? (
                  <LockKeyholeOpen size={40} />
                ) : (
                  <LockKeyhole className="lock" size={40} />
                )}
              </div>
              <small>Exact · Misplaced · Missing</small>
            </>
          ) : (
            <small>Green · exact　 Gold · elsewhere　 Grey · missing</small>
          )}
          <div className="rows">
            {b.rows.map(({ value, marks }, k) => (
              <div key={k} className="guess">
                {value.split('').map((c, j) => (
                  <b key={j} className={lock ? '' : tones[marks[j]]}>
                    {c}
                  </b>
                ))}
                {lock && <span>{marks.join(' · ')}</span>}
              </div>
            ))}
          </div>
          {!disabled && (
            <div className="guess">
              {Array.from({ length: b.length }, (_, k) => (
                <b key={k}>{value[k] || '_'}</b>
              ))}
            </div>
          )}
          <small>
            {b.rows.length} / {b.limit} attempts
          </small>
        </>
      )}
      {b.answer && <h3>Answer · {b.answer}</h3>}
      {disabled && !b.answer && (
        <strong>{p.solved ? 'Solved!' : 'Run complete.'} Waiting for the others…</strong>
      )}
      {!disabled && (
        <div className="keyboard">
          {digits.map((row) => (
            <div key={row}>
              {row.split('').map((c) => (
                <button
                  className={'key ' + (!lock && letters.has(c) ? tones[letters.get(c)!] : '')}
                  disabled={hang && letters.has(c)}
                  key={c}
                  onClick={() => key(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          ))}
          {!hang && (
            <div>
              <button className="key" aria-label="Delete" onClick={() => key('Backspace')}>
                <Delete size={16} />
              </button>
              <button
                className="key enter"
                disabled={value.length !== b.length}
                onClick={() => key('Enter')}
              >
                Submit <CornerDownLeft size={15} />
              </button>
            </div>
          )}
        </div>
      )}
      {b.progress.map((a, j) => (
        <small key={j}>
          {r.players[j].name} ·{' '}
          {a.solved
            ? 'Solved'
            : a.done
              ? 'Finished'
              : hang
                ? a.lives + ' lives'
                : a.attempts + ' tries'}
        </small>
      ))}
    </div>
  )
}
