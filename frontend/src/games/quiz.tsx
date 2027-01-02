import { useEffect, useRef, useState } from 'react'
import { act } from '../state'
import { Check, LockKeyhole, X } from 'lucide-react'
import type { Props } from './types'
export default function Quiz({ b, r, v }: Props<'quiz'>) {
  const [pending, select] = useState(-1)
  const box = useRef<HTMLDivElement>(null)
  const sent = useRef(false)
  const revealed = b.answer !== undefined
  const picked = b.mine === -1 ? pending : b.mine
  async function submit(at: number) {
    if (sent.current || picked !== -1 || revealed || v.phase !== 'Answer') return
    sent.current = true
    select(at)
    if (!(await act({ at }))) {
      sent.current = false
      select(-1)
    }
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        !/^([1-4])$/.test(e.key) ||
        document.querySelector('dialog[open]') ||
        (e.target as Element)?.closest?.('input,select,textarea,[contenteditable]')
      )
        return
      box.current?.querySelectorAll('button')[+e.key - 1]?.click()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div className="quiz">
      <small>{b.topic}</small>
      <h2>{b.prompt}</h2>
      <div ref={box} className={'answers ' + (b.options.some((a) => a.length > 24) ? 'long' : '')}>
        {b.options.map((a, k) => {
          const chosen = k === picked,
            correct = k === b.answer
          return (
            <button
              className={
                'answer ' + (correct ? 'right' : chosen ? (revealed ? 'wrong' : 'picked') : '')
              }
              key={k}
              disabled={revealed || picked !== -1}
              aria-pressed={chosen}
              aria-keyshortcuts={String(k + 1)}
              onClick={() => submit(k)}
            >
              <b>{'ABCD'[k]}</b>
              <span>{a}</span>
              {correct ? (
                <Check aria-label="Correct" />
              ) : chosen ? (
                revealed ? (
                  <X aria-label="Incorrect" />
                ) : (
                  <LockKeyhole aria-label="Selected" />
                )
              ) : null}
            </button>
          )
        })}
      </div>
      <div aria-live="polite" className="answerInfo">
        {revealed ? (
          <>
            <strong>
              {b.mine === b.answer ? 'Correct' : b.mine === -1 ? 'Time’s up' : 'Incorrect'} · +
              {b.earned ?? 0} pts
            </strong>
            <p>{b.explanation}</p>
          </>
        ) : (
          <>
            <span>
              {picked !== -1
                ? 'Your choice · ' +
                  'ABCD'[picked] +
                  (b.mine === -1 ? ' · Sending…' : ' · Locked in')
                : 'Choose one answer'}
            </span>
            <small>
              <LockKeyhole size={16} />
              {b.locked} / {r.players.length} locked in
            </small>
          </>
        )}
      </div>
      {b.recap && (
        <details>
          <summary>Review answers</summary>
          {b.recap.map((q, k) => (
            <div className="review" key={k}>
              <b>
                {k + 1}. {q.prompt}
              </b>
              <p>
                {q.correct} · {q.explanation}
              </p>
            </div>
          ))}
        </details>
      )}
    </div>
  )
}
