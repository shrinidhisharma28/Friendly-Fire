import { describe, it, expect } from 'vitest'
import { defaults, type Id } from '@ff/shared'
import { registry } from '../src/games'
import { feedback } from '../src/games/puzzles'
import { validateBank } from '../src/data/quiz'
function game<K extends Id>(id: K, n = 2) {
  return new registry[id](n, defaults(id)) as InstanceType<(typeof registry)[K]>
}
describe('authoritative games', () => {
  it('Tic-Tac-Toe rejects occupied and out-of-turn moves, scores wins and draws', () => {
    const a = game('ttt')
    expect(() => a.action(1, { at: 1 })).toThrow()
    a.action(0, { at: 0 })
    expect(() => a.action(1, { at: 0 })).toThrow()
    for (const at of [3, 1, 4, 2]) a.action(a.turn, { at })
    expect(a.line.sort()).toEqual([0, 1, 2])
    expect(a.points).toEqual([3, 0])
    expect(a.winners).toEqual([0])
    const b = game('ttt')
    for (const at of [0, 1, 2, 4, 3, 5, 7, 6, 8]) b.action(b.turn, { at })
    expect(b.winners).toEqual([])
    expect(b.points).toEqual([1, 1])
  })
  it('Orbit Four applies gravity, alternating rounds and diagonal runs', () => {
    const g = game('four')
    g.s.rounds = 3
    for (const at of [0, 1, 1, 2, 4, 2, 2, 3, 4, 3, 4, 3, 3]) g.action(g.turn, { at })
    expect(g.line.length).toBe(4)
    g.timeout()
    expect(g.turn).toBe(1)
    for (const at of [4, 1, 4, 1, 4, 1, 4]) g.action(g.turn, { at })
    g.timeout()
    for (const at of [0, 0, 1, 1, 2, 2, 3]) g.action(g.turn, { at })
    expect(g.winners).toEqual([0])
  })
  it('Stone Paper Scissors conceals picks and replays draws', () => {
    const g = game('hands')
    g.action(0, { at: 2 })
    expect(g.board(1).choices[0]).toBe(3)
    expect(() => g.action(0, { at: 1 })).toThrow()
    g.action(1, { at: 2 })
    g.timeout()
    expect(g.decisive).toBe(0)
    g.action(0, { at: 0 })
    g.action(1, { at: 2 })
    g.timeout()
    g.action(0, { at: 1 })
    g.timeout()
    g.timeout()
    expect(g.winners).toEqual([0])
  })
  it('Letter Rush checks repeats, privacy, words and ranking', () => {
    expect(feedback('APPLE', 'ALLEY')).toEqual([2, 1, 0, 1, 0])
    const g = game('word')
    g.target = 'APPLE'
    expect(() => g.action(0, { value: 'QQQQQ' })).toThrow()
    g.action(0, { value: 'PEACH' })
    g.action(1, { value: 'APPLE' })
    expect(JSON.stringify(g.view(1))).not.toContain('PEACH')
    expect(JSON.stringify(g.view(0))).not.toContain('APPLE')
    g.action(0, { value: 'APPLE' })
    expect(g.winners).toEqual([1])
    expect(g.board(1).answer).toBe('APPLE')
  })
  it('Lock and Key allows leading zeroes and hides position mapping', () => {
    const g = game('lock')
    expect(new Set(g.target).size).toBe(4)
    g.target = '0827'
    expect(() => g.action(1, { value: '1111' })).toThrow()
    g.action(1, { value: '0729' })
    expect(g.rows[1][0].marks).toEqual([2, 1, 1])
    expect(JSON.stringify(g.view(0))).not.toContain('0827')
    g.action(0, { value: '0827' })
    g.timeout()
    expect(g.winners).toEqual([0])
  })
  it('Snake and Ladder follows paths, overshoots and lands exactly', () => {
    const g = game('snake')
    g.action(0, { kind: 'roll' })
    expect(g.roll).toBeGreaterThan(0)
    g.pos[0] = 0
    g.advance(0, 3)
    expect(g.pos[0]).toBe(22)
    g.pos[0] = 98
    g.advance(0, 3)
    expect(g.pos[0]).toBe(98)
    g.advance(0, 2)
    expect(g.winners).toEqual([0])
  })
  it('Chess reaches checkmate and applies clock, promotion, draw and special moves', () => {
    const g = game('chess')
    for (const [at, to] of [
      [53, 45],
      [12, 28],
      [54, 38],
      [3, 39],
    ])
      g.action(g.turn, { at, to })
    expect(g.reason).toBe('Checkmate')
    expect(g.winners).toEqual([1])
    const castle = game('chess')
    castle.engine.load('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
    castle.action(0, { at: 60, to: 62 })
    expect(castle.board().cells[61]).toBe('wr')
    const promotion = game('chess')
    promotion.engine.load('7k/P7/8/8/8/8/8/4K3 w - - 0 1')
    promotion.action(0, { at: 8, to: 0, value: 'q' })
    expect(promotion.board().cells[0]).toBe('wq')
    promotion.timeout()
    expect(promotion.winners).toEqual([0])
    const rep = game('chess')
    for (let j = 0; j < 2; j++)
      for (const [at, to] of [
        [62, 45],
        [6, 21],
        [45, 62],
        [21, 6],
      ])
        rep.action(rep.turn, { at, to })
    expect(rep.winners).toEqual([])
    const ep = game('chess')
    for (const [at, to] of [
      [52, 36],
      [8, 16],
      [36, 28],
      [11, 27],
      [28, 19],
    ])
      ep.action(ep.turn, { at, to })
    expect(ep.board().cells[27]).toBe('')
    ep.action(1, { kind: 'offer' })
    ep.action(0, { kind: 'accept' })
    expect(ep.winners).toEqual([])
  })
  it('Checkers forces multi-jumps, crowns and detects no opposing pieces', () => {
    const g = game('checkers')
    expect(g.cells.filter((c) => c === 0)).toHaveLength(12)
    g.cells.fill(-1)
    g.cells[33] = 0
    g.cells[26] = 1
    g.cells[12] = 1
    expect(() => g.action(0, { at: 33, to: 24 })).toThrow()
    g.action(0, { at: 33, to: 19 })
    expect(g.forced).toBe(19)
    g.action(0, { at: 19, to: 5 })
    expect(g.cells[5]).toBe(2)
    expect(g.winners).toEqual([0])
  })
  it('Harbor Strike validates deployments, masks and reveals ships, ends after 17 hits', () => {
    const g = game('fleet')
    expect(() => g.action(0, { kind: 'place', at: 8 })).toThrow()
    g.action(0, { kind: 'place', at: 10 })
    expect(() => g.action(0, { kind: 'place', at: 10 })).toThrow()
    for (const i of [0, 1]) {
      g.action(i, { kind: 'auto' })
      g.action(i, { kind: 'confirm' })
    }
    expect(g.board(0).target.every((t) => t === 'water')).toBe(true)
    const shots = g.ships[1].flat()
    for (let i = 0; i < 17; i++) {
      g.action(0, { kind: 'fire', at: shots[i] })
      if (i < 16) g.action(1, { kind: 'fire', at: i })
      if (i === 0) expect(() => g.action(0, { kind: 'fire', at: shots[i] })).toThrow()
    }
    expect(g.winners).toEqual([0])
    expect(g.board(1).target).toEqual(g.board(0).own)
  })
  it('Memory Match conceals pairs and blocks input during reveal', () => {
    const g = game('memory')
    expect(g.board().cards.every((x) => x === -1)).toBe(true)
    g.action(0, { at: 0 })
    g.action(0, { at: g.deck.findIndex((c) => c !== g.deck[0]) })
    expect(() => g.action(0, { at: 2 })).toThrow()
    g.timeout()
    for (let j = 0; j < 8; j++) {
      g.action(1, { at: g.deck.indexOf(j) })
      g.action(1, { at: g.deck.lastIndexOf(j) })
    }
    expect(g.winners).toEqual([1])
  })
  it('Hangman reveals every occurrence, consumes lives, rejects repeats', () => {
    const g = game('hang')
    g.target = 'OTTER'
    g.action(0, { value: 'T' })
    expect(g.mask(0)).toBe('_TT__')
    expect(() => g.action(0, { value: 'T' })).toThrow()
    for (const value of 'ABCDFG') g.action(1, { value })
    for (const value of 'OER') g.action(0, { value })
    expect(g.lives[1]).toBe(0)
    expect(g.winners).toEqual([0])
  })
  it('Dots and Boxes awards both sides of a shared line and preserves turn', () => {
    const g = game('dots')
    for (const at of [0, 1, 3, 4, 12, 14, 13]) g.action(g.turn, { at })
    expect(g.points[0]).toBe(2)
    expect(g.turn).toBe(0)
    g.edges.forEach((p, at) => {
      if (p < 0) g.action(g.turn, { at })
    })
    expect(g.winners).not.toBeNull()
    expect(g.points[0] + g.points[1]).toBe(9)
  })
  it('Reaction Battle never discloses signal delay and rejects second taps', () => {
    const g = game('reaction')
    for (let j = 0; j < 3; j++) {
      expect(g.view(0).remaining).toBeNull()
      g.action(0, { kind: 'tap' })
      expect(() => g.action(0, { kind: 'tap' })).toThrow()
      g.timeout()
      g.action(1, { kind: 'tap' })
      g.timeout()
    }
    expect(g.points).toEqual([0, 6])
    expect(g.winners).toEqual([1])
  })
  it('Quiz Battle gives a bounded time bonus and hides solutions until reveal', () => {
    const g = game('quiz')
    expect(validateBank()).toBeGreaterThanOrEqual(120)
    expect(new Set(g.deck.map((q) => q.prompt)).size).toBe(5)
    for (const q of g.deck) {
      expect(g.board(0)).not.toHaveProperty('answer')
      g.action(0, { at: q.answer })
      expect(() => g.action(0, { at: 1 })).toThrow()
      g.action(1, { at: (q.answer + 1) % 4 })
      expect(g.board(0).answer).toBe(q.answer)
      g.timeout()
    }
    expect(g.points[0]).toBeGreaterThanOrEqual(500)
    expect(g.points[0]).toBeLessThanOrEqual(750)
    expect(g.winners).toEqual([0])
  })
  it('Color Clash enforces edge adjacency, skips blocked players and totals territory', () => {
    const g = game('color', 6)
    expect(() => g.action(0, { at: 11 })).toThrow()
    for (let j = 0; j < 100 && !g.winners; j++) g.action(g.turn, { at: g.legal[0] })
    expect(g.points.reduce((a, b) => a + b)).toBe(100)
    expect(g.winners).not.toBeNull()
  })
})
import { arithmetic } from '../src/data/arithmetic'
import { topics } from '@ff/shared'
it('independently verifies 120 numerical questions and checks every quiz configuration', () => {
  const prompts = new Set<string>()
  arithmetic.forEach((group, k) =>
    group.forEach(([question, answer, note]) => {
      const [a, b] = question.match(/\d+/g)!.map(Number)
      const result = +answer
      if (k === 0) expect(result / a).toBe(b)
      if (k === 1)
        expect(result).toBe(Array.from({ length: b }, (_, j) => j + 1).reduce((x, y) => x + y))
      if (k === 2) expect(Math.sqrt(result)).toBe(a)
      if (k === 3) expect(result / 2 - b).toBe(a)
      if (k === 4) expect((result * 100) / b).toBe(a)
      if (k === 5) expect(a * result + b).toBe(Number(question.split(' = ')[1]))
      expect(note.length).toBeGreaterThan(12)
      prompts.add(question)
    }),
  )
  expect(prompts.size).toBe(120)
  for (const category of [...topics, 'Mixed'])
    for (const difficulty of ['Easy', 'Medium', 'Hard']) {
      const g = new registry.quiz(10, { category, difficulty, rounds: 20, timer: 15 })
      expect(new Set(g.deck.map((q) => q.prompt)).size).toBe(20)
      for (const q of g.deck) {
        expect(new Set(q.options).size).toBe(4)
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(q.explanation).toBeTruthy()
      }
    }
})
