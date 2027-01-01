import { useState, type ReactNode } from 'react'
import { Modal } from './common'
import { act } from './state'
export function Classic({
  legal,
  turn,
  i,
  pieces,
  reset,
}: {
  legal: { from: number; to: number; promote?: boolean }[]
  turn: number
  i: number
  pieces: ReactNode[]
  reset: number
}) {
  const [focus, set] = useState(-1),
    [target, promote] = useState(-1)
  const selected = legal.some((m) => m.from === focus) ? focus : reset
  function play(k: number) {
    const move = legal.find((m) => m.from === selected && m.to === k)
    if (!move) return set(k)
    if (move.promote) return promote(k)
    act({ at: selected, to: k })
    set(-1)
  }
  return (
    <>
      <div className="gridBoard classic">
        {Array.from({ length: 64 }, (_, j) => {
          const k = i ? 63 - j : j,
            can = legal.some((m) => m.from === k),
            dest = legal.some((m) => m.from === selected && m.to === k)
          return (
            <button
              key={k}
              aria-label={'abcdefgh'[k % 8] + (8 - (k >> 3))}
              className={
                ((k + (k >> 3)) % 2 ? 'dark ' : 'light ') +
                (turn === i ? (selected === k ? 'picked' : dest ? 'dest' : can ? 'can' : '') : '')
              }
              disabled={turn !== i || (!can && !dest)}
              onClick={() => play(k)}
            >
              {pieces[k]}
            </button>
          )
        })}
      </div>
      {target >= 0 && (
        <Modal title="Promote pawn" close={() => promote(-1)}>
          <div className="actions">
            {['Queen', 'Rook', 'Bishop', 'Knight'].map((p, j) => (
              <button
                key={p}
                className="btn compact secondary"
                onClick={() => {
                  act({ at: selected, to: target, value: 'qrbn'[j] })
                  promote(-1)
                  set(-1)
                }}
              >
                {p}
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}
