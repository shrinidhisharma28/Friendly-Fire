import { useState } from 'react'
import type { Props } from './types'
import { act } from '../state'
export default function Fleet({ b, i, v }: Props<'fleet'>) {
  const [vertical, set] = useState(false),
    deploy = v.phase === 'Deploy',
    placing = deploy && !b.locked[i]
  function grid(own: boolean) {
    return (
      <div className="gridBoard fleet">
        {(own ? b.own : b.target).map((state, k) => (
          <button
            key={k}
            className={state}
            aria-label={
              (own ? 'Own ' : 'Target ') +
              'ABCDEFGHIJ'[k % 10] +
              (Math.floor(k / 10) + 1) +
              ' ' +
              state
            }
            disabled={
              own
                ? !placing || b.count >= 5 || state !== 'water'
                : v.turn !== i || state !== 'water'
            }
            onClick={() => act({ kind: own ? 'place' : 'fire', at: k, vertical })}
          >
            {state === 'hit' || state === 'sunk' ? '✕' : state === 'miss' ? '•' : ''}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className="stack">
      {deploy ? (
        placing ? (
          <>
            <p>
              {b.count === 5
                ? 'Fleet ready. Confirm to lock your layout.'
                : 'Place your ' +
                  ['carrier', 'battleship', 'cruiser', 'submarine', 'destroyer'][b.count] +
                  ' · ' +
                  b.lengths[b.count] +
                  ' cells'}
            </p>
            <div className="actions">
              <button className="btn compact secondary" onClick={() => set(!vertical)}>
                Rotate · {vertical ? 'Vertical' : 'Horizontal'}
              </button>
              <button className="btn compact secondary" onClick={() => act({ kind: 'auto' })}>
                Auto place
              </button>
              <button disabled={!b.count} className="text" onClick={() => act({ kind: 'undo' })}>
                Undo
              </button>
              <button
                className="btn compact"
                disabled={b.count !== 5}
                onClick={() => act({ kind: 'confirm' })}
              >
                Confirm
              </button>
            </div>
          </>
        ) : (
          <p>Fleet locked. Waiting for your opponent.</p>
        )
      ) : (
        <>
          <h3>Target waters · {b.report}</h3>
          {grid(false)}
        </>
      )}
      <h3>Your waters · {b.sunk.filter(Boolean).length} ships lost</h3>
      {grid(true)}
    </div>
  )
}
