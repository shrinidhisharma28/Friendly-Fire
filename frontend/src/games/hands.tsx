import { Hand, HandFist, Scissors } from 'lucide-react'
import { act } from '../state'
import type { Props } from './types'
const signs = [HandFist, Hand, Scissors],
  names = ['Stone', 'Paper', 'Scissors']
export default function Hands({ b, i, r }: Props<'hands'>) {
  return (
    <div className="stack">
      <h2>
        {b.choices[i] < 0
          ? 'Choose your hand'
          : b.choices[1 - i] === -1
            ? 'Hand locked'
            : 'Hands locked'}
      </h2>
      <div className="hands">
        {signs.map((Icon, k) => (
          <button
            key={k}
            className={b.choices[i] === k ? 'picked' : ''}
            disabled={b.choices[i] >= 0}
            onClick={() => act({ at: k })}
          >
            <Icon />
            {names[k]}
          </button>
        ))}
      </div>
      {r.players.map((p, j) => (
        <div key={j} className="row">
          <b>{p.name}</b>
          {b.choices[j] < 0 ? 'Waiting' : names[b.choices[j]] || 'Locked'}
        </div>
      ))}
      <small>{b.decisive} decisive rounds</small>
    </div>
  )
}
