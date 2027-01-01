import { useEffect, useState } from 'react'
import { Classic } from '../classic'
import { act, useStore } from '../state'
import type { Props } from './types'
const icons: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', p: '♟', n: '♞' }
export default function Chess({ b, i, v, r }: Props<'chess'>) {
  const t = useStore((s) => s.received),
    [now, tick] = useState(performance.now())
  useEffect(() => {
    const id = setInterval(() => tick(performance.now()), 250)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="stack">
      <div className="row">
        {b.clocks.map((ms, p) => {
          const s = Math.max(
            0,
            Math.ceil(
              (ms - (p === v.turn && !v.winners && !r.paused ? Math.max(0, now - t) : 0)) / 1000,
            ),
          )
          return (
            <b key={p}>
              {p ? 'Black' : 'White'} {p === i ? '(you)' : ''}{' '}
              {!!r.settings.clock && Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')}
            </b>
          )
        })}
      </div>
      {b.check && <strong className="accent">Check</strong>}
      <Classic
        legal={b.legal}
        turn={v.turn}
        i={i}
        reset={-1}
        pieces={b.cells.map((p, j) =>
          p ? (
            <span key={j} className={p[0] === 'w' ? 'whitePiece' : 'blackPiece'}>
              {icons[p[1]]}
            </span>
          ) : null,
        )}
      />
      <p>
        Captured ·{' '}
        {b.captured.map((x, j) => (
          <span key={j} className={x[0] === 'w' ? 'whitePiece' : 'blackPiece'}>
            {icons[x[1]]}
          </span>
        ))}
      </p>
      <p className="history">
        {b.history.map((m, j) => (j % 2 ? '' : j / 2 + 1 + '. ') + m).join(' ')}
      </p>
      <div className="actions">
        {b.offer === 1 - i ? (
          <>
            <button className="btn compact" onClick={() => act({ kind: 'accept' })}>
              Accept draw
            </button>
            <button className="text" onClick={() => act({ kind: 'decline' })}>
              Decline
            </button>
          </>
        ) : (
          <button className="text" disabled={b.offer === i} onClick={() => act({ kind: 'offer' })}>
            {b.offer === i ? 'Draw offered' : 'Offer draw'}
          </button>
        )}
        <button
          className="text"
          onClick={() => {
            if (confirm('Resign this match?')) act({ kind: 'resign' })
          }}
        >
          Resign
        </button>
      </div>
    </div>
  )
}
