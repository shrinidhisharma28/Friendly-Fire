import type { Id, Settings } from '@ff/shared'
import type { Game } from './base'
import { Tic, Four } from './lines'
import { Memory, Color, Snake, Dots } from './boards'
import { Word, Lock, Hang } from './puzzles'
import { Chess, Checkers } from './classics'
import { Fleet } from './fleet'
import { Quiz, Reaction, Hands } from './speed'
export const registry = {
  ttt: Tic,
  four: Four,
  hands: Hands,
  word: Word,
  hang: Hang,
  lock: Lock,
  snake: Snake,
  chess: Chess,
  checkers: Checkers,
  fleet: Fleet,
  memory: Memory,
  dots: Dots,
  reaction: Reaction,
  quiz: Quiz,
  color: Color,
} satisfies Record<Id, new (n: number, s: Settings) => Game>
export type Board<K extends Id> = ReturnType<InstanceType<(typeof registry)[K]>['board']>
