import { randomInt } from 'node:crypto'
import { Game, best, cell, check, list, shuffle, pick } from './base'
import type { Settings, Action } from '@ff/shared'
export class Snake extends Game {
  pos = this.players(() => 0)
  roll = 0
  last = -1
  step = 0
  paths: Record<number, number> = {
    3: 22,
    8: 30,
    20: 41,
    28: 76,
    40: 59,
    51: 67,
    71: 92,
    80: 99,
    17: 4,
    32: 10,
    48: 26,
    62: 19,
    73: 53,
    87: 64,
    95: 75,
    98: 78,
  }
  constructor(n: number, s: Settings) {
    super(n, s)
    if (s.layout === 'Random') {
      const a = shuffle(list(98, (i) => i + 2))
      this.paths = {}
      for (let j = 0; j < 32; j += 2) {
        const [x, y] = a.slice(j, j + 2).sort((a, b) => a - b)
        if (j % 4) this.paths[x] = y
        else this.paths[y] = x
      }
    }
  }
  apply(i: number, a: Action) {
    check(a.kind === 'roll')
    this.advance(i, randomInt(1, 7))
  }
  advance(i: number, d: number) {
    this.last = i
    this.roll = d
    this.step++
    const t = this.pos[i] + d
    if (t <= 100) this.pos[i] = this.paths[t] ?? t
    this.points = [...this.pos]
    this.metrics = this.pos.map((p) => 'Square ' + p)
    if (t === 100) this.finish([i], 'Reached square 100')
    else if (d !== 6 || this.s.bonus !== 'On') this.next()
  }
  board() {
    return { paths: this.paths, pos: this.pos, roll: this.roll, last: this.last, step: this.step }
  }
}
export class Memory extends Game {
  deck = shuffle(list(+this.s.size, (i) => i >> 1))
  owner = this.deck.map(() => -1)
  open: number[] = []
  apply(i: number, a: Action) {
    const k = cell(a.at, this.deck.length)
    check(this.owner[k] === -1 && !this.open.includes(k) && this.open.length < 2)
    this.open.push(k)
    if (this.open.length < 2) return
    if (this.deck[k] === this.deck[this.open[0]]) {
      this.open.forEach((x) => (this.owner[x] = i))
      this.open = []
      this.points[i]++
      this.metrics[i] = this.points[i] + ' pairs'
      if (!this.owner.includes(-1)) this.finish(best(this.points), 'All pairs found')
    } else {
      this.phase = 'Reveal'
      this.after(1250)
    }
  }
  timeout() {
    this.phase = 'Play'
    this.open = []
    this.next()
  }
  board() {
    return {
      cards: this.deck.map((v, j) => (this.owner[j] >= 0 || this.open.includes(j) ? v : -1)),
      owner: this.owner,
    }
  }
}
export class Dots extends Game {
  size = +this.s.size
  edges = list(2 * this.size * (this.size - 1), () => -1)
  boxes = list((this.size - 1) ** 2, () => -1)
  apply(i: number, a: Action) {
    const k = cell(a.at, this.edges.length)
    check(this.edges[k] === -1)
    this.edges[k] = i
    let got = 0
    const w = this.size - 1,
      offset = w * this.size
    this.boxes.forEach((p, j) => {
      const left = offset + j + Math.floor(j / w)
      if (p < 0 && [j, j + w, left, left + 1].every((x) => this.edges[x] >= 0)) {
        this.boxes[j] = i
        got++
      }
    })
    this.points[i] += got
    this.metrics[i] = this.points[i] + ' boxes'
    if (!this.edges.includes(-1)) this.finish(best(this.points), 'All boxes claimed')
    else if (!got) this.next()
  }
  board() {
    return { edges: this.edges, boxes: this.boxes, size: this.size }
  }
}
export class Color extends Game {
  size = +this.s.size
  cells = list(this.size ** 2, () => -1)
  legal: number[] = []
  constructor(n: number, s: Settings) {
    super(n, s)
    const z = this.size - 1,
      m = Math.floor(z / 2),
      end = this.cells.length - 1
    const starts = [
      [],
      [],
      [0, end],
      [0, z, end - m],
      [0, end, z, end - z],
      [0, end, z, end - z, m * this.size + m],
      [0, end, z, end - z, m, end - m],
    ][n]
    starts.forEach((x, i) => (this.cells[x] = i))
    if (s.obstacles === 'On')
      for (const x of [
        2 * this.size + 2,
        3 * this.size + z - 2,
        2 * this.size + m,
        this.size * (m - 1) + 2,
      ]) {
        if (this.cells[x] < 0 && this.cells[end - x] < 0) this.cells[x] = this.cells[end - x] = -2
      }
    this.scan()
    this.count()
    this.turnClock()
  }
  scan() {
    const w = this.size
    this.legal = this.cells.flatMap((v, k) =>
      v === -1 &&
      [k - w, k + w, k % w ? k - 1 : -1, k % w < w - 1 ? k + 1 : -1].some(
        (x) => this.cells[x] === this.turn,
      )
        ? [k]
        : [],
    )
  }
  count() {
    const total = this.cells.filter((v) => v !== -2).length
    this.points = this.players((i) => this.cells.filter((v) => v === i).length)
    this.metrics = this.points.map((v) => ((100 * v) / total).toFixed(1) + '%')
  }
  apply(i: number, a: Action) {
    const k = cell(a.at, this.cells.length)
    check(this.legal.includes(k), 'Claim a highlighted tile.')
    this.cells[k] = i
    this.count()
    for (let t = 0; t < this.n; t++) {
      this.next()
      this.scan()
      if (this.legal.length) return
    }
    this.metrics.forEach((m, i) => {
      if (parseFloat(m) >= 60) this.badges[i].push('Territory King')
    })
    this.finish(best(this.points), 'No more expansion')
  }
  timeout() {
    this.apply(this.turn, { at: pick(this.legal) })
  }
  board() {
    return { cells: this.cells, size: this.size, legal: this.legal }
  }
}
