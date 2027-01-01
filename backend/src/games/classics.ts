import { Chess as Engine, type Square } from 'chess.js'
import { Game, cell, check, list } from './base'
import type { Settings, Action } from '@ff/shared'
const coord = (k: number) => ('abcdefgh'[k % 8] + (8 - (k >> 3))) as Square
const index = (s: string) => (8 - Number(s[1])) * 8 + 'abcdefgh'.indexOf(s[0])
export class Chess extends Game {
  engine = new Engine()
  offer = -1
  clocks = [+this.s.clock * 60000, +this.s.clock * 60000]
  constructor(n: number, s: Settings) {
    super(n, s)
    this.after(this.clocks[0])
  }
  finish(winners: number[], reason: string) {
    if (this.deadline) this.clocks[this.turn] = this.remaining()!
    super.finish(winners, reason)
  }
  interrupt(a: Action) {
    return ['resign', 'accept', 'decline', 'offer'].includes(a.kind ?? '')
  }
  apply(i: number, a: Action) {
    if (a.kind === 'resign') return this.win(1 - i, 'Resignation')
    if (a.kind === 'offer') {
      check(this.offer < 0)
      this.offer = i
      return
    }
    if (a.kind === 'accept' || a.kind === 'decline') {
      check(this.offer === 1 - i)
      this.offer = -1
      if (a.kind === 'accept') this.finish([], 'Agreed draw')
      return
    }
    const from = coord(cell(a.at, 64)),
      to = coord(cell(a.to, 64))
    const m = this.engine
      .moves({ square: from, verbose: true })
      .find((m) => m.to === to && (!m.promotion || m.promotion === a.value))
    check(m, 'Illegal chess move.')
    if (this.deadline) this.clocks[i] = this.remaining()!
    this.engine.move(m)
    if (this.offer !== i) this.offer = -1
    this.turn = 1 - i
    this.after(this.clocks[this.turn])
    this.metrics = this.players(
      (p) =>
        (p ? 'Black' : 'White') +
        ' · ' +
        Math.floor((this.engine.history().length + 1 - p) / 2) +
        ' moves',
    )
    if (this.engine.isCheckmate()) this.win(i, 'Checkmate')
    else if (this.engine.isStalemate()) this.finish([], 'Stalemate')
    else if (this.engine.isInsufficientMaterial()) this.finish([], 'Insufficient material')
    else if (this.engine.isThreefoldRepetition()) this.finish([], 'Threefold repetition')
    else if (this.engine.isDrawByFiftyMoves()) this.finish([], 'Fifty-move rule')
  }
  timeout() {
    this.clocks[this.turn] = 0
    this.deadline = 0
    const other = 1 - this.turn,
      pieces = this.engine
        .board()
        .flat()
        .filter((p) => p && p.type !== 'k')
    const mine = pieces.filter((p) => p!.color === (other ? 'b' : 'w'))
    const theirs = pieces.filter((p) => p!.color !== (other ? 'b' : 'w'))
    const loneKnight =
      mine.length === 1 && mine[0]!.type === 'n' && theirs.every((p) => p!.type === 'q')
    const bishops = pieces.filter((p) => p!.type === 'b')
    const complexes = new Set(
      bishops.map((p) => {
        const k = index(p!.square)
        return (k + (k >> 3)) % 2
      }),
    )
    const loneComplex =
      mine.every((p) => p!.type === 'b') &&
      complexes.size === 1 &&
      !pieces.some((p) => ['p', 'n'].includes(p!.type))
    if (!mine.length || this.engine.isInsufficientMaterial() || loneKnight || loneComplex)
      this.finish([], 'Flag fall without mating material')
    else this.win(other, 'Time expired')
  }
  board() {
    const history = this.engine.history({ verbose: true })
    return {
      cells: this.engine
        .board()
        .flat()
        .map((p) => (p ? p.color + p.type : '')),
      legal: this.engine
        .moves({ verbose: true })
        .map((m) => ({ from: index(m.from), to: index(m.to), promote: !!m.promotion })),
      history: history.map((m) => m.san),
      captured: history
        .filter((m) => m.captured)
        .map((m) => (m.color === 'w' ? 'b' : 'w') + m.captured),
      check: this.engine.inCheck(),
      offer: this.offer,
      clocks: this.clocks.map((v, k) => (k === this.turn && this.deadline ? this.remaining()! : v)),
    }
  }
}
export class Checkers extends Game {
  cells: number[] = list(64, (k) =>
    (k + (k >> 3)) % 2 === 0 || (k >= 24 && k < 40) ? -1 : k < 24 ? 1 : 0,
  )
  forced = -1
  quiet = 0
  seen = new Map<string, number>([[this.key(), 1]])
  key() {
    return this.cells.join(',') + '/' + this.turn
  }
  moves() {
    const jumps: { from: number; to: number; over: number }[] = [],
      steps: typeof jumps = []
    this.cells.forEach((v, k) => {
      if (v < 0 || v % 2 !== this.turn || (this.forced >= 0 && k !== this.forced)) return
      for (const y of v >= 2 ? [-1, 1] : v ? [1] : [-1])
        for (const x of [-1, 1]) {
          const near = k + 8 * y + x,
            far = k + 16 * y + 2 * x
          if ((k % 8) + x < 0 || (k % 8) + x >= 8) continue
          if (this.cells[near] === -1) steps.push({ from: k, to: near, over: -1 })
          else if (
            this.cells[near] >= 0 &&
            this.cells[near] % 2 !== this.turn &&
            (k % 8) + 2 * x >= 0 &&
            (k % 8) + 2 * x < 8 &&
            this.cells[far] === -1
          )
            jumps.push({ from: k, to: far, over: near })
        }
    })
    return jumps.length || this.forced >= 0 ? jumps : steps
  }
  interrupt(a: Action) {
    return a.kind === 'resign'
  }
  apply(i: number, a: Action) {
    if (a.kind === 'resign') return this.finish([1 - i], 'Resignation')
    const m = this.moves().find((m) => m.from === a.at && m.to === a.to)
    check(m, 'Complete any mandatory jump.')
    const { from, to, over } = m,
      piece = this.cells[from],
      crown = piece < 2 && (i ? to >= 56 : to < 8)
    this.cells[to] = crown ? piece + 2 : piece
    this.cells[from] = -1
    this.quiet = over >= 0 || crown ? 0 : this.quiet + 1
    if (over >= 0) {
      this.cells[over] = -1
      this.points[i]++
      this.metrics[i] = this.points[i] + ' captures'
      this.forced = to
      if (!crown && this.moves().length) return
    }
    this.forced = -1
    this.next()
    const key = this.key(),
      count = (this.seen.get(key) || 0) + 1
    this.seen.set(key, count)
    if (!this.moves().length) this.finish([i], 'No legal moves')
    else if (count >= 3 || this.quiet >= 80)
      this.finish([], count >= 3 ? 'Threefold repetition' : '80 quiet plies')
  }
  board() {
    return { cells: this.cells, legal: this.moves(), forced: this.forced }
  }
}
