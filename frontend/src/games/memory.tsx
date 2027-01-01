import { colors } from '@ff/shared'
import type { Props } from './types'
import { act } from '../state'
const marks = '🍒 🚀 🐬 🥝 🌵 🏀 🌍 🔥 ⭐ 🎯 🎲 🍕 🦋 🏆 🐼 ⚡ 🍉 🌙'.split(' ')
export default function Memory({ b, i, v }: Props<'memory'>) {
  return (
    <div
      className="gridBoard memory"
      style={{ gridTemplateColumns: 'repeat(' + (b.cards.length === 16 ? 4 : 6) + ',1fr)' }}
    >
      {b.cards.map((x, k) => (
        <button
          key={k}
          aria-label={'Card ' + (k + 1)}
          style={{ borderColor: colors[b.owner[k]] }}
          disabled={i !== v.turn || x >= 0}
          onClick={() => act({ at: k })}
        >
          {x < 0 ? '?' : <span>{marks[x]}</span>}
        </button>
      ))}
    </div>
  )
}
