import { Classic } from '../classic'
import { act } from '../state'
import type { Props } from './types'
import { colors } from '@ff/shared'
export default function Checkers({ b, i, v }: Props<'checkers'>) {
  return (
    <div className="stack">
      <p>
        {b.forced >= 0
          ? 'Continue the jump'
          : b.legal[0]?.over >= 0
            ? 'Capture required'
            : 'Choose a piece to move'}{' '}
        · You play {i ? 'blue' : 'red'}
      </p>
      <Classic
        legal={b.legal}
        turn={v.turn}
        i={i}
        reset={b.forced}
        pieces={b.cells.map((x, k) =>
          x < 0 ? null : (
            <span key={k + '-' + x} className="checker" style={{ background: colors[x % 2] }}>
              {x >= 2 ? '♛' : ''}
            </span>
          ),
        )}
      />
      <p>
        Captured · Red {v.points[0]} / Blue {v.points[1]}
      </p>
      <button
        className="text"
        onClick={() => {
          if (confirm('Resign this match?')) act({ kind: 'resign' })
        }}
      >
        Resign
      </button>
    </div>
  )
}
