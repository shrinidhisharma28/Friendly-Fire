import { colors } from '@ff/shared'
import type { Props } from './types'
import { act } from '../state'
export default function Tic({ b, i, v, r }: Props<'ttt'>) {
  return (
    <div className="stack">
      <div className="center gap-6">
        {r.players.map((p, j) => (
          <b key={j} style={{ color: colors[j] }}>
            {j ? 'O' : 'X'} · {p.name}
          </b>
        ))}
      </div>
      <div className="gridBoard tic">
        {b.cells.map((x, k) => (
          <button
            aria-label={'Square ' + (k + 1)}
            key={k}
            className={b.line.includes(k) ? 'glow' : ''}
            disabled={x !== -1 || i !== v.turn}
            onClick={() => act({ at: k })}
          >
            <span style={{ color: colors[x] }}>{x === 0 ? 'X' : x === 1 ? 'O' : ''}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
