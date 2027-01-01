import { colors, symbols } from '@ff/shared'
import type { Props } from './types'
import { act } from '../state'
export default function Dots({ b, i, v, r }: Props<'dots'>) {
  const n = b.size,
    w = n - 1
  return (
    <svg className="gridBoard" viewBox={[-20, -20, w * 60 + 40, w * 60 + 40].join(' ')}>
      {b.boxes.map(
        (p, j) =>
          p >= 0 && (
            <g
              key={j}
              transform={'translate(' + (j % w) * 60 + ' ' + Math.floor(j / w) * 60 + ')'}
              fill={colors[p]}
            >
              <rect width="60" height="60" opacity=".18" />
              <text x="30" y="36" textAnchor="middle">
                {symbols[p]}
              </text>
            </g>
          ),
      )}
      {b.edges.map((p, j) => {
        const vert = j >= w * n,
          k = vert ? j - w * n : j,
          width = vert ? n : w,
          x = (k % width) * 60,
          y = Math.floor(k / width) * 60,
          enabled = p < 0 && i === v.turn && !v.winners && !r.paused
        const coords = { x1: x, y1: y, x2: x + (vert ? 0 : 60), y2: y + (vert ? 60 : 0) }
        return (
          <g
            className={enabled ? 'edge' : ''}
            key={j}
            tabIndex={enabled ? 0 : -1}
            role="button"
            aria-label={'Edge ' + (j + 1)}
            onClick={() => enabled && act({ at: j })}
            onKeyDown={(e) => {
              if (enabled && ['Enter', ' '].includes(e.key)) {
                e.preventDefault()
                act({ at: j })
              }
            }}
          >
            <line {...coords} stroke={colors[p] || '#37465c'} strokeWidth={p < 0 ? 2 : 6} />
            <rect
              x={x + (vert ? -14 : 8)}
              y={y + (vert ? 8 : -14)}
              width={vert ? 28 : 44}
              height={vert ? 44 : 28}
              fill="transparent"
            />
          </g>
        )
      })}
      {Array.from({ length: n * n }, (_, j) => (
        <circle
          key={j}
          cx={(j % n) * 60}
          cy={Math.floor(j / n) * 60}
          r={5}
          fill="white"
          pointerEvents="none"
        />
      ))}
    </svg>
  )
}
