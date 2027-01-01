import { colors, symbols } from '@ff/shared'
import type { Props } from './types'
import { act } from '../state'
function xy(k: number) {
  const y = Math.floor((k - 1) / 10),
    x = (k - 1) % 10
  return [y % 2 ? 9 - x : x, 9 - y]
}
export default function Snake({ b, i, v, r }: Props<'snake'>) {
  return (
    <div className="stack">
      <div className="gridBoard snake">
        {Array.from({ length: 100 }, (_, j) => {
          const [x, y] = xy(j + 1),
            end = b.paths[j + 1]
          return (
            <div
              key={j}
              style={{
                gridColumn: x + 1,
                gridRow: y + 1,
                background: end ? (end > j + 1 ? '#135446' : '#6c293c') : '',
              }}
            >
              {j + 1}
              {end && (
                <b>
                  {end > j + 1 ? '↗' : '↘'}
                  {end}
                </b>
              )}
            </div>
          )
        })}
        <svg viewBox="0 0 100 100">
          {Object.entries(b.paths).map(([key, t]) => {
            const [x, y] = xy(+key),
              [a, c] = xy(t)
            return (
              <path
                key={key}
                d={
                  'M' +
                  (x * 10 + 5) +
                  ' ' +
                  (y * 10 + 5) +
                  (t > +key ? ' L' : ' Q' + (x * 10 + 15) + ' ' + (c * 10 + 10) + ' ') +
                  (a * 10 + 5) +
                  ' ' +
                  (c * 10 + 5)
                }
                fill="none"
                strokeWidth={1.2}
                stroke={t > +key ? '#4ade80' : '#ff4655'}
                strokeDasharray={t > +key ? '1 1' : ''}
              />
            )
          })}
        </svg>
        {b.pos.map((k, p) => {
          const [x, y] = xy(k || 1)
          return (
            <span
              key={p}
              style={{
                left: 10 * x + 2 + (p % 3) * 1.7 + '%',
                top: 10 * y + 3 + Math.floor(p / 3) * 2 + '%',
                color: colors[p],
                opacity: k ? 1 : 0,
              }}
            >
              {symbols[p]}
            </span>
          )
        })}
      </div>
      <div className="actions center">
        <button className="btn" disabled={i !== v.turn} onClick={() => act({ kind: 'roll' })}>
          Roll dice
        </button>
        {b.last >= 0 && (
          <b>
            {r.players[b.last].name}{' '}
            <span className="dice" key={b.step}>
              {'⚀⚁⚂⚃⚄⚅'[b.roll - 1]}
            </span>{' '}
            {b.roll}
          </b>
        )}
      </div>
    </div>
  )
}
