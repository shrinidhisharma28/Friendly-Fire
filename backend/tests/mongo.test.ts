import { it, expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { connect, Repository, Matches, Stats, Users } from '../src/db'
import type { Result } from '@ff/shared'
it.skipIf(!process.env.TEST_MONGODB_URI)(
  'persists a single MongoDB result across retries and repository reloads',
  async () => {
    await connect(process.env.TEST_MONGODB_URI)
    const repo = new Repository(),
      id = randomUUID()
    const players = await Promise.all([repo.create('Red', 0), repo.create('Blue', 1)])
    const ids = players.map((p) => p.id)
    try {
      const match: Result = {
        id,
        roomId: randomUUID(),
        status: 'FINISHED',
        game: 'ttt',
        players: players.map(({ id, name, avatar }, i) => ({
          id,
          name,
          avatar,
          points: i === 0 ? 3 : 0,
          badges: [],
        })),
        reason: 'Line completed',
        duration: 2600,
        winners: [ids[0]],
        completed: Date.now(),
      }
      await Promise.all([repo.record(match), repo.record(match)])
      const other = new Repository()
      expect(await Matches.countDocuments({ id })).toBe(1)
      expect((await other.history(ids[0]))[0].winners).toEqual([ids[0]])
      expect((await other.user(ids[0]))!.achievements).toContain('First Victory')
      expect(await Stats.findOne({ id: ids[0] })).toMatchObject({ wins: 1, played: 1, high: 3 })
      expect(await Users.findOne({ id: ids[1] })).toMatchObject({ losses: 1, draws: 0 })
      expect((await other.leaderboard('ttt')).some((p) => p.id === ids[0])).toBe(true)
    } finally {
      await Promise.all([
        Matches.deleteOne({ id }),
        Users.deleteMany({ id: { $in: ids } }),
        Stats.deleteMany({ id: { $in: ids } }),
      ])
      await mongoose.disconnect()
    }
  },
)
