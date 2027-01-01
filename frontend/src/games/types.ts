import type { GameView, RoomView, Id } from '@ff/shared'
import type { Board } from '../../../backend/src/games'
export interface Props<K extends Id | undefined = undefined> {
  i: number
  r: RoomView
  v: GameView
  b: K extends Id ? Board<K> : unknown
}
