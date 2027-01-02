import { arithmetic } from '../data/arithmetic'
import { randomInt } from 'node:crypto'
import { Game, check, best, cell, shuffle } from './base'
import type { Settings, Action } from '@ff/shared'
import { quickDeck } from '../data/quick'
import { bank } from '../data/quiz'
abstract class Rounds extends Game {
  turn = -1
  parallel = true
  submitted = this.players(() => -1)
  times = this.players(() => -1)
  startAt = 0
  abstract begin(): void
  abstract score(): void
  abstract choose(a: Action): number
  beginTimer(ms: number) {
    this.startAt = performance.now()
    this.after(ms)
  }
  apply(i: number, a: Action) {
    check(this.submitted[i] < 0, 'Entry already locked.')
    const v = this.choose(a)
    this.times[i] = Math.max(0, Math.round(performance.now() - this.startAt))
    this.submitted[i] = v
    if (this.submitted.every((v) => v >= 0)) this.reveal()
  }
  reveal() {
    this.score()
    this.phase = 'Reveal'
    this.after(this instanceof Quiz ? (this.s.category === 'Quick Mix' ? 2000 : 4500) : 2400)
  }
  complete() {
    return this.round >= +this.s.rounds
  }
  final() {
    return best(this.points)
  }
  timeout() {
    if (this.phase !== 'Reveal') return this.reveal()
    if (this.complete()) {
      const top = this.final()
      return this.finish(top.length === this.n && this.n === 2 ? [] : top, 'Final standings')
    }
    this.round++
    this.submitted.fill(-1)
    this.times.fill(-1)
    this.begin()
  }
  shown() {
    return this.phase === 'Reveal' || !!this.winners
  }
}
export class Hands extends Rounds {
  decisive = 0
  constructor(n: number, s: Settings) {
    super(n, s)
    this.begin()
  }
  begin() {
    this.reason = ''
    this.phase = 'Choose'
    this.beginTimer(+this.s.timer * 1000)
  }
  choose(a: Action) {
    return cell(a.at, 3)
  }
  score() {
    const [a, b] = this.submitted
    if (a === b) {
      this.reason = 'Tie · replay this hand'
      return
    }
    const winner = b < 0 || (a >= 0 && (a - b + 3) % 3 === 1) ? 0 : 1
    this.points[winner]++
    this.decisive++
    this.reason = a < 0 || b < 0 ? 'Selection timed out' : 'Hands revealed'
    this.metrics = this.points.map((p) => p + ' hands won')
  }
  complete() {
    return Math.max(...this.points) > +this.s.rounds / 2
  }
  board(i: number) {
    return {
      choices: this.submitted.map((v, j) => (i === j || this.shown() ? v : v < 0 ? -1 : 3)),
      decisive: this.decisive,
    }
  }
}
export class Reaction extends Rounds {
  valid = this.players<number[]>(() => [])
  constructor(n: number, s: Settings) {
    super(n, s)
    this.begin()
  }
  begin() {
    this.phase = 'Wait'
    this.after(randomInt(2000, 7001))
  }
  choose(a: Action) {
    check(a.kind === 'tap')
    return this.phase === 'Wait' ? 0 : 1
  }
  timeout() {
    if (this.phase === 'Wait') {
      this.phase = 'Go'
      this.beginTimer(5000)
    } else super.timeout()
  }
  score() {
    this.submitted.forEach((v, i) => {
      if (v !== 1) return
      const t = this.times[i]
      this.points[i] +=
        this.n - this.times.filter((u, j) => this.submitted[j] === 1 && u < t).length
      this.valid[i].push(t)
      this.metrics[i] = Math.round(this.avg(i)) + ' ms avg'
      if (t < 200) this.badges[i].push('Lightning Fast')
    })
  }
  avg(i: number) {
    const a = this.valid[i]
    return a.length ? a.reduce((x, y) => x + y) / a.length : Infinity
  }
  final() {
    const top = best(this.points),
      fastest = Math.min(...top.map((i) => this.avg(i)))
    return fastest === Infinity ? [] : top.filter((i) => this.avg(i) === fastest)
  }
  board(i: number) {
    return {
      pressed: this.submitted[i],
      results: this.submitted.map((v, j) =>
        this.shown() || j === i ? (v === 1 ? this.times[j] : v === 0 ? -2 : -1) : -1,
      ),
    }
  }
  view(i: number) {
    const v = super.view(i)
    if (this.phase === 'Wait') v.remaining = null
    return v
  }
}
function questions(s: Settings) {
  const math = shuffle([...arithmetic, bank[3].rows])[0]
  const pool = bank
    .map((g, j) => (j === 3 ? { ...g, rows: math } : g))
    .filter((g) => s.category === 'Mixed' || s.category === g.topic)
  return shuffle(
    pool.flatMap((g) =>
      g.rows.map(([clue, answer, note]) => {
        const reverse = s.difficulty === 'Hard',
          index = reverse ? 0 : 1,
          correct = reverse ? clue : answer
        const others = shuffle(g.rows.map((r) => r[index]).filter((x) => x !== correct))
        if (s.difficulty === 'Medium')
          others.sort(
            (a, b) => Math.abs(a.length - correct.length) - Math.abs(b.length - correct.length),
          )
        const options = shuffle([correct, ...others.slice(0, 3)])
        return {
          topic: g.topic,
          prompt: reverse ? 'Which clue matches “' + answer + '”?' : g.prompt + ' ' + clue,
          options,
          answer: options.indexOf(correct),
          explanation: note,
        }
      }),
    ),
  ).slice(0, +s.rounds)
}
export class Quiz extends Rounds {
  deck: ReturnType<typeof questions>
  questionIds: string[] = []
  recap: { prompt: string; correct: string; explanation: string }[] = []
  earned = this.players(() => 0)
  correct = this.players(() => 0)
  constructor(n: number, s: Settings, previous: readonly string[] = []) {
    super(n, s)
    if (s.category === 'Quick Mix') {
      const rows = quickDeck(+s.rounds, previous)
      this.questionIds = rows.map((q) => q.id)
      this.deck = rows
    } else this.deck = questions(s)
    this.begin()
  }
  begin() {
    this.phase = 'Answer'
    this.beginTimer(+this.s.timer * 1000)
  }
  choose(a: Action) {
    return cell(a.at, 4)
  }
  score() {
    const q = this.deck[this.round - 1]
    this.recap.push({ prompt: q.prompt, correct: q.options[q.answer], explanation: q.explanation })
    this.earned.fill(0)
    this.submitted.forEach((v, i) => {
      if (v === this.deck[this.round - 1].answer) {
        this.correct[i]++
        this.earned[i] =
          100 + Math.max(0, Math.round(50 * (1 - this.times[i] / (+this.s.timer * 1000))))
        this.points[i] += this.earned[i]
      }
      this.metrics[i] = this.correct[i] + ' / ' + this.round + ' correct'
    })
  }
  board(i: number) {
    const { prompt, topic, options, answer, explanation } = this.deck[this.round - 1]
    return {
      prompt,
      topic,
      options,
      mine: this.submitted[i],
      locked: this.submitted.filter((v) => v >= 0).length,
      ...(this.shown() ? { answer, explanation, earned: this.earned[i] } : {}),
      ...(this.winners ? { recap: this.recap } : {}),
    }
  }
}
