import { randomInt } from 'node:crypto'
import type { Settings, Action, GameView } from '@ff/shared'
export class RuleError extends Error {}
export function check(ok: unknown, msg = 'That move is not allowed.'): asserts ok {
  if (!ok) throw new RuleError(msg)
}
export const list = <T>(n: number, fn: (i: number) => T) =>
  Array.from({ length: n }, (_, i) => fn(i))
export const pick = <T>(a: T[]) => a[randomInt(a.length)]
export function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const best = (scores: number[]) =>
  scores.flatMap((s, i) => (s === Math.max(...scores) ? [i] : []))
export function cell(x: number | undefined, n: number) {
  check(x !== undefined && Number.isInteger(x) && x >= 0 && x < n)
  return x
}
export abstract class Game {
  turn = 0
  round = 1
  phase = 'Play'
  reason = ''
  winners: number[] | null = null
  deadline = 0
  started = performance.now()
  ended = 0
  pausedAt = 0
  parallel = false
  points: number[]
  badges: string[][]
  metrics: string[]
  constructor(
    public n: number,
    public s: Settings,
  ) {
    this.points = list(n, () => 0)
    this.badges = list(n, () => [])
    this.metrics = list(n, () => '')
  }
  players<T>(fn: (i: number) => T) {
    return list(this.n, fn)
  }
  after(ms: number) {
    this.deadline = ms ? performance.now() + ms : 0
  }
  turnClock() {
    this.after(Number(this.s.timer || 0) * 1000)
  }
  next() {
    this.turn = (this.turn + 1) % this.n
    this.turnClock()
  }
  remaining() {
    return this.deadline
      ? Math.max(0, Math.ceil(this.deadline - (this.pausedAt || performance.now())))
      : null
  }
  pause() {
    if (!this.parallel && !this.winners && !this.pausedAt) this.pausedAt = performance.now()
  }
  resume() {
    if (this.pausedAt) {
      const delta = performance.now() - this.pausedAt
      if (this.deadline) this.deadline += delta
      this.started += delta
      this.pausedAt = 0
    }
  }
  finish(winners: number[], reason: string) {
    this.winners = winners
    this.reason = reason
    this.deadline = 0
    this.ended = this.pausedAt || performance.now()
    this.pausedAt = 0
    this.phase = 'Finished'
  }
  win(i: number, reason: string) {
    this.points[i]++
    this.finish([i], reason)
  }
  forfeit(i: number) {
    const remaining = this.players((j) => j).filter((j) => j !== i)
    const high = Math.max(...remaining.map((j) => this.points[j]))
    this.finish(
      remaining.filter((j) => this.points[j] === high),
      'Player forfeit',
    )
  }
  action(i: number, a: Action) {
    check(i >= 0 && i < this.n && !this.winners && !this.pausedAt, 'Game is not active.')
    check(this.remaining() !== 0, 'Time is up.')
    check(this.phase !== 'Reveal', 'Wait for the next round.')
    check(this.turn === -1 || i === this.turn || this.interrupt(a), 'Wait for your turn.')
    this.apply(i, a)
  }
  interrupt(_a: Action) {
    return false
  }
  abstract apply(i: number, a: Action): void
  abstract board(i: number): unknown
  timeout() {
    this.forfeit(this.turn)
  }
  view(i: number): GameView {
    return {
      turn: this.turn,
      round: this.round,
      points: this.points,
      phase: this.phase,
      reason: this.reason,
      winners: this.winners,
      remaining: this.remaining(),
      metrics: this.metrics,
      elapsed: Math.floor((this.ended || this.pausedAt || performance.now()) - this.started),
      board: this.board(i),
    }
  }
}
