import { act } from '../state'
import type { Props } from './types'
export default function Quiz({ b, r, v }: Props<'quiz'>) {
  return (
    <div className="stack">
      <small>
        {b.topic} · {b.locked} / {r.players.length} locked in
      </small>
      <h2>{b.prompt}</h2>
      {b.options.map((a, k) => (
        <button
          className={'answer ' + (b.answer === k ? 'right' : b.mine === k ? 'picked' : '')}
          disabled={b.mine !== -1}
          key={k}
          onClick={() => act({ at: k })}
        >
          {'ABCD'[k]}　{a}
          {b.mine === k ? ' · Your choice' : ''}
        </button>
      ))}
      {b.explanation && (
        <>
          <p>{b.explanation}</p>
          {r.players
            .map((p, j) => ({ p, score: v.points[j] }))
            .sort((a, b) => b.score - a.score)
            .map(({ p, score }, j) => (
              <small key={p.id}>
                {j + 1}. {p.name} · {score} pts
              </small>
            ))}
        </>
      )}
    </div>
  )
}
