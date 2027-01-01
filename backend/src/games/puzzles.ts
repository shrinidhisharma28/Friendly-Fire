import { Game, pick, list, check, shuffle, best } from './base'
import { categories, dictionary, targets } from '../data/words'
import type { Action, Settings } from '@ff/shared'
export function feedback(target: string, guess: string) {
  const left = target.split(''),
    result = left.map((x, j) => {
      if (x !== guess[j]) return 0
      left[j] = ''
      return 2
    })
  return result.map((v, j) => {
    if (v) return v
    const k = left.indexOf(guess[j])
    if (k < 0) return 0
    left[k] = ''
    return 1
  })
}
type Row = { value: string; marks: number[] }
abstract class Puzzle extends Game {
  turn = -1
  parallel = true
  target = ''
  category = ''
  rows: Row[][] = []
  times: number[] = []
  lives: number[] = []
  limit = 6
  began = 0
  past: string[] = []
  constructor(
    n: number,
    s: Settings,
    public mode: 'word' | 'hang' | 'lock',
  ) {
    super(n, s)
    this.reset()
  }
  reset() {
    this.metrics.fill('')
    this.phase = 'Solve'
    this.rows = this.players(() => [])
    this.times = this.players(() => -1)
    this.lives = this.players(() => 6)
    this.began = performance.now()
    this.after(+this.s.duration * 1000)
    if (this.mode === 'word') this.target = pick(targets.filter((t) => !this.past.includes(t)))
    if (this.mode === 'hang') {
      this.category =
        this.s.category === 'Mixed' ? pick(Object.keys(categories)) : String(this.s.category)
      this.target = pick(categories[this.category].split(' ')).toUpperCase()
      this.limit = 26
    }
    if (this.mode === 'lock') {
      const digits = '0123456789'.split('')
      this.limit = +this.s.attempts
      this.target = (
        this.s.repeats === 'On'
          ? list(+this.s.digits, () => pick(digits))
          : shuffle(digits).slice(0, +this.s.digits)
      ).join('')
    }
  }
  mask(i: number) {
    return this.target
      .split('')
      .map((c) => (this.rows[i].some((r) => r.value === c) ? c : '_'))
      .join('')
  }
  done(i: number) {
    return this.times[i] >= 0 || this.rows[i].length >= this.limit || !this.lives[i]
  }
  apply(i: number, a: Action) {
    const value = a.value?.toUpperCase(),
      rows = this.rows[i]
    check(value && !this.done(i), 'Your run is complete.')
    let solved = value === this.target
    if (this.mode === 'hang') {
      check(/^[A-Z]$/.test(value) && !rows.some((r) => r.value === value), 'Pick an unused letter.')
      const hit = this.target.includes(value)
      if (!hit) this.lives[i]--
      rows.push({ value, marks: [hit ? 2 : 0] })
      solved = !this.mask(i).includes('_')
    } else {
      if (this.mode === 'word') check(dictionary.has(value), 'Enter a five-letter English word.')
      else {
        check(
          /^\d+$/.test(value) && value.length === this.target.length,
          'Enter the correct number of digits.',
        )
        check(
          this.s.repeats === 'On' || new Set(value).size === value.length,
          'Use distinct digits.',
        )
      }
      const marks = feedback(this.target, value)
      rows.push({
        value,
        marks:
          this.mode === 'word' ? marks : [2, 1, 0].map((k) => marks.filter((x) => x === k).length),
      })
    }
    if (solved) {
      this.times[i] = Math.round(performance.now() - this.began)
      if (this.mode === 'word' && rows.length <= 2) this.badges[i].push('Word Master')
      if (this.mode === 'lock' && rows.length <= 3) this.badges[i].push('Mastermind')
    }
    this.metrics[i] =
      (this.mode === 'hang' ? this.lives[i] + ' lives' : rows.length + ' tries') +
      (solved ? ' · ' + (this.times[i] / 1000).toFixed(2) + 's' : '')
    if (this.rows.every((_, j) => this.done(j))) this.timeout()
  }
  timeout() {
    if (this.phase === 'Reveal') {
      this.round++
      this.reset()
      return
    }
    const cost = (i: number) => (this.mode === 'hang' ? 6 - this.lives[i] : this.rows[i].length)
    this.times.forEach((t, i) => {
      if (t >= 0)
        this.points[i] +=
          this.n -
          this.times.filter(
            (u, j) => u >= 0 && (cost(j) < cost(i) || (cost(j) === cost(i) && u < t)),
          ).length
    })
    this.past.push(this.target)
    if (this.round < +this.s.rounds) {
      this.phase = 'Reveal'
      this.after(3500)
    } else this.finish(Math.max(...this.points) ? best(this.points) : [], 'Answer · ' + this.target)
  }
  board(i: number) {
    return {
      rows: this.rows[i],
      limit: this.limit,
      category: this.category,
      mask: this.mode === 'hang' ? this.mask(i) : '',
      length: this.target.length,
      answer: this.winners || this.phase === 'Reveal' ? this.target : '',
      progress: this.players((j) => ({
        attempts: this.rows[j].length,
        done: this.done(j),
        solved: this.times[j] >= 0,
        lives: this.lives[j],
      })),
    }
  }
}
export class Word extends Puzzle {
  constructor(n: number, s: Settings) {
    super(n, s, 'word')
  }
}
export class Lock extends Puzzle {
  constructor(n: number, s: Settings) {
    super(n, s, 'lock')
  }
}
export class Hang extends Puzzle {
  constructor(n: number, s: Settings) {
    super(n, s, 'hang')
  }
}
