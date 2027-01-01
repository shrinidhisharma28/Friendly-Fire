import { Game, check, cell, list, shuffle } from './base'
import type { Action } from '@ff/shared'
const lengths = [5, 4, 3, 3, 2]
export function placement(ships: number[][], at: number, vertical = false) {
  const path = list(lengths[ships.length] ?? 0, (j) => at + j * (vertical ? 10 : 1))
  return path.every(
    (x) =>
      x < 100 &&
      (vertical || Math.floor(x / 10) === Math.floor(at / 10)) &&
      !ships.flat().includes(x),
  )
    ? path
    : []
}
export class Fleet extends Game {
  phase = 'Deploy'
  turn = -1
  ships: number[][][] = [[], []]
  locked = [false, false]
  shots: number[][] = [[], []]
  report = ''
  apply(i: number, a: Action) {
    const mine = this.ships[i],
      other = this.ships[1 - i],
      fired = this.shots[i]
    if (this.phase === 'Deploy') {
      check(!this.locked[i], 'Fleet already confirmed.')
      if (a.kind === 'auto') {
        mine.length = 0
        for (const len of lengths) {
          const path = shuffle(list(200, (j) => j))
            .map((x) => placement(mine, x % 100, x >= 100))
            .find((p) => p.length === len)
          check(path)
          mine.push(path)
        }
      } else if (a.kind === 'undo') {
        check(mine.length)
        mine.pop()
      } else if (a.kind === 'confirm') {
        check(mine.length === 5, 'Place all five ships.')
        this.locked[i] = true
        if (this.locked.every(Boolean)) {
          this.phase = 'Battle'
          this.turn = 0
        }
      } else {
        check(a.kind === 'place')
        const path = placement(mine, cell(a.at, 100), a.vertical)
        check(path.length, 'Ship overlaps or goes out of bounds.')
        mine.push(path)
      }
      return
    }
    check(a.kind === 'fire')
    const x = cell(a.at, 100)
    check(!fired.includes(x), 'Already targeted.')
    fired.push(x)
    const hit = other.find((ship) => ship.includes(x))
    this.report = !hit ? 'Miss' : hit.every((k) => fired.includes(k)) ? 'Sunk' : 'Hit'
    if (hit) this.points[i]++
    this.metrics[i] = this.points[i] + ' hits / ' + fired.length + ' shots'
    if (this.points[i] === 17) this.finish([i], 'Fleet destroyed')
    else this.next()
  }
  board(i: number) {
    const grid = (p: number) =>
      list(100, (k) => {
        const ship = this.ships[p].find((a) => a.includes(k)),
          shots = this.shots[1 - p]
        if (shots.includes(k))
          return !ship ? 'miss' : ship.every((x) => shots.includes(x)) ? 'sunk' : 'hit'
        return ship && (i === p || this.winners) ? 'ship' : 'water'
      })
    return {
      own: grid(i),
      target: grid(1 - i),
      locked: this.locked,
      report: this.report,
      count: this.ships[i].length,
      lengths,
      sunk: this.ships[i].map((ship) => ship.every((x) => this.shots[1 - i].includes(x))),
    }
  }
}
