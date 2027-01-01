import { Game, check, cell, list, best } from './base'
import type { Settings, Action } from '@ff/shared'
abstract class Lines extends Game {
  cells: number[] = []
  line: number[] = []
  last = -1
  wins = [0, 0]
  constructor(
    n: number,
    s: Settings,
    public width: number,
  ) {
    super(n, s)
    this.reset()
  }
  reset() {
    this.cells = list(this.width === 3 ? 9 : 42, () => -1)
    this.line = []
    this.last = -1
    this.reason = ''
    this.phase = 'Play'
    this.turn = (this.round - 1) % 2
    this.turnClock()
  }
  landing(x: number) {
    let k = x
    if (this.width === 7) while (this.cells[k + 7] === -1) k += 7
    return k
  }
  apply(i: number, a: Action) {
    const k = this.landing(cell(a.at, this.width === 3 ? 9 : 7))
    check(this.cells[k] === -1, 'Choose an empty space.')
    this.cells[k] = i
    this.last = k
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ]) {
      const line = [k]
      for (const sign of [-1, 1])
        for (let j = 1; j <= 6; j++) {
          const x = (k % this.width) + dx * j * sign,
            y = Math.floor(k / this.width) + dy * j * sign,
            t = y * this.width + x
          if (x < 0 || x >= this.width || this.cells[t] !== i) break
          line.push(t)
        }
      if (line.length >= (this.width === 3 ? 3 : 4)) {
        this.line = line
        return this.close(i, 'Line completed')
      }
    }
    if (!this.cells.includes(-1)) this.close(-1, 'Board full')
    else this.next()
  }
  close(i: number, why: string) {
    if (i < 0) this.points = this.points.map((p) => p + 1)
    else {
      this.points[i] += 3
      this.wins[i]++
    }
    this.reason = why
    this.metrics = this.wins.map((w) => w + ' rounds won')
    if (this.round >= +this.s.rounds || Math.max(...this.wins) > +this.s.rounds / 2) {
      const leaders = best(this.points)
      this.finish(leaders.length > 1 ? [] : leaders, why)
    } else {
      this.phase = 'Reveal'
      this.after(2600)
    }
  }
  timeout() {
    if (this.phase === 'Reveal') {
      this.round++
      this.reset()
    } else this.close(1 - this.turn, 'Turn expired')
  }
  board() {
    return {
      cells: this.cells,
      line: this.line,
      last: this.last,
      landing: list(this.width, (x) => this.landing(x)),
    }
  }
}
export class Tic extends Lines {
  constructor(n: number, s: Settings) {
    super(n, s, 3)
  }
}
export class Four extends Lines {
  constructor(n: number, s: Settings) {
    super(n, s, 7)
  }
}
