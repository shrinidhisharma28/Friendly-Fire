import { colors, symbols } from '@ff/shared'
import type { Props } from './types'
import { act } from '../state'
export default function Color({ b, i, v }: Props<'color'>) {
  return (
    <div className="gridBoard color" style={{ gridTemplateColumns: 'repeat(' + b.size + ',1fr)' }}>
      {b.cells.map((x, k) => {
        const valid = i === v.turn && b.legal.includes(k)
        return (
          <button
            key={k}
            aria-label={'Tile ' + (k + 1)}
            disabled={!valid}
            onClick={() => act({ at: k })}
            style={{
              background: x >= 0 ? colors[x] : x === -2 ? '#040612' : valid ? colors[i] + '44' : '',
              borderColor: valid ? colors[i] : '',
            }}
          >
            {x >= 0 ? <span>{symbols[x]}</span> : x === -2 ? '×' : valid ? '+' : ''}
          </button>
        )
      })}
    </div>
  )
}
