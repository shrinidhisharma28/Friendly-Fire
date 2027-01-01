import { useState } from 'react'
import { colors } from '@ff/shared'
import type { Props } from './types'
import { act } from '../state'
export default function Four({ b, i, v }: Props<'four'>) {
  const [hover, set] = useState(-1)
  return (
    <div className="gridBoard four" onMouseLeave={() => set(-1)}>
      {b.cells.map((x, k) => (
        <button
          aria-label={'Column ' + ((k % 7) + 1) + ' row ' + (Math.floor(k / 7) + 1)}
          key={k}
          disabled={b.cells[k % 7] >= 0 || v.turn !== i}
          onMouseEnter={() => set(k % 7)}
          onFocus={() => set(k % 7)}
          onClick={() => act({ at: k % 7 })}
        >
          <span
            className={(b.line.includes(k) ? 'glow ' : '') + (k === b.last ? 'drop' : '')}
            style={{
              background:
                x >= 0 ? colors[x] : b.landing[hover] === k && v.turn === i ? colors[i] + '66' : '',
            }}
          />
        </button>
      ))}
    </div>
  )
}
