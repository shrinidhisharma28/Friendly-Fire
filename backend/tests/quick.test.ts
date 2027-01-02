import { it, expect } from 'vitest'
import { defaults } from '@ff/shared'
import { Quiz } from '../src/games/speed'
import { validateQuick } from '../src/data/quick'
import bank from '../src/data/quick-mix.json'
it('checks every item, the topic balance and the option contract at startup', () => {
  expect(validateQuick(bank).map((g) => g.length)).toEqual([20, 20, 20, 20, 20])
  for (const invalid of [
    { id: bank[1].id },
    { prompt: bank[1].prompt },
    { options: ['A', 'a', 'C', 'D'] },
    { answer: 4 },
    { explanation: ' ' },
    { prompt: 'word '.repeat(13) },
    { topic: 'Words' },
  ]) {
    expect(() => validateQuick([{ ...bank[0], ...invalid }, ...bank.slice(1)])).toThrow()
  }
  expect(defaults('quiz')).toEqual({
    difficulty: 'Easy',
    category: 'Quick Mix',
    timer: 8,
    rounds: 5,
  })
})
it.each([5, 10, 20])(
  'deals %i balanced questions with remapped answers and a fresh rematch',
  (rounds) => {
    const s = { ...defaults('quiz'), rounds }
    const g = new Quiz(10, s)
    expect(new Set(g.questionIds).size).toBe(rounds)
    for (const topic of new Set(bank.map((q) => q.topic)))
      expect(g.deck.filter((q) => q.topic === topic)).toHaveLength(rounds / 5)
    for (const q of g.deck) {
      const source = bank.find((row) => row.prompt === q.prompt)!
      expect(q.options[q.answer]).toBe(source.options[source.answer])
      expect([...q.options].sort()).toEqual([...source.options].sort())
    }
    const next = new Quiz(10, s, g.questionIds)
    expect(next.questionIds.some((id) => g.questionIds.includes(id))).toBe(false)
    expect(next.board(0)).toEqual(next.board(9))
    expect(next.board(0)).not.toHaveProperty('explanation')
    expect(next.board(0)).not.toHaveProperty('recap')
    expect(next.board(0)).not.toHaveProperty('answer')
  },
)
it('reveals on lock or timeout and only gives a recap once the game ends', () => {
  const g = new Quiz(2, defaults('quiz'))
  g.action(0, { at: g.deck[0].answer })
  expect(g.board(1).mine).toBe(-1)
  expect(g.board(1).locked).toBe(1)
  expect(g.board(1)).not.toHaveProperty('answer')
  expect(() => g.action(0, { at: 0 })).toThrow()
  g.action(1, { at: (g.deck[0].answer + 1) % 4 })
  expect(g.phase).toEqual('Reveal')
  expect(g.remaining()).toBeGreaterThan(1800)
  expect(g.remaining()).toBeLessThanOrEqual(2000)
  expect(g.board(1).earned).toBe(0)
  expect(g.board(0).earned).toBeGreaterThanOrEqual(100)
  expect(g.board(0)).not.toHaveProperty('recap')
  g.timeout()
  expect(g.board(0).locked).toBe(0)
  g.deadline = performance.now() - 1
  expect(() => g.action(1, { at: 2 })).toThrow('Time is up')
  for (let k = 0; k < 8; k++) g.timeout()
  expect(g.winners).toEqual([0])
  expect(g.board(1).recap).toHaveLength(5)
  expect(g.points[1]).toBe(0)
})
it('keeps legacy quiz timing and draws on equal scores', () => {
  const g = new Quiz(2, { ...defaults('quiz'), category: 'Mixed', difficulty: 'Hard', timer: 15 })
  for (let i = 0; i < 5; i++) {
    g.timeout()
    expect(g.remaining()).toBeGreaterThan(4250)
    expect(g.remaining()).toBeLessThanOrEqual(4500)
    g.timeout()
  }
  expect(g.winners).toEqual([])
})
