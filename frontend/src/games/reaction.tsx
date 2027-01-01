import { act } from '../state'
import type { Props } from './types'
export default function Reaction({ b, r, v }: Props<'reaction'>) {
  return (
    <div className="stack">
      <button
        disabled={b.pressed >= 0}
        className={'reactPad ' + (v.phase === 'Go' ? 'go' : '')}
        onPointerDown={() => act({ kind: 'tap' })}
        onClick={(e) => {
          if (e.detail === 0) act({ kind: 'tap' })
        }}
      >
        {b.pressed === 0
          ? 'False start!'
          : b.pressed === 1
            ? 'Locked'
            : v.phase === 'Go'
              ? 'Tap now!'
              : v.phase === 'Wait'
                ? 'Wait for green…'
                : 'Time up'}
      </button>
      {b.results.map((t, j) => (
        <div className="row" key={j}>
          {r.players[j].name}
          <b>{t === -2 ? 'False start' : t === -1 ? '—' : t + ' ms'}</b>
        </div>
      ))}
      <small>Server time includes network delay. Casual play only.</small>
    </div>
  )
}
