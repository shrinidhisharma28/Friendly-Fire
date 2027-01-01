import { randomUUID } from 'node:crypto'
import mongoose, { Schema, model } from 'mongoose'
import type { User, Result, Id, Stat, Entry } from '@ff/shared'
import { ids } from '@ff/shared'
const stats = {
  played: Number,
  wins: Number,
  losses: Number,
  draws: Number,
  high: Number,
  last: Number,
}
const userSchema = new Schema(
  {
    id: { type: String, unique: true },
    name: String,
    avatar: Number,
    prefs: { sound: Boolean, appearance: String },
    achievements: [String],
    created: { type: Date, default: Date.now },
    ...stats,
  },
  { id: false, versionKey: false },
)
userSchema.index({ wins: -1, played: 1 })
const matchSchema = new Schema(
  {
    id: { type: String, unique: true },
    roomId: String,
    game: String,
    players: [
      { _id: false, id: String, name: String, avatar: Number, points: Number, badges: [String] },
    ],
    winners: [String],
    duration: Number,
    reason: String,
    status: String,
    completed: Number,
  },
  { id: false, versionKey: false },
)
matchSchema.index({ 'players.id': 1, completed: -1 })
matchSchema.index({ game: 1, completed: -1 })
const statSchema = new Schema(
  { id: String, game: String, name: String, avatar: Number, ...stats },
  { id: false, versionKey: false },
)
statSchema.index({ id: 1, game: 1 }, { unique: true })
statSchema.index({ game: 1, wins: -1 })
export const Users = model('User', userSchema),
  Matches = model('Match', matchSchema),
  Stats = model('PlayerStat', statSchema)
export const connected = () => mongoose.connection.readyState === 1
export const uri = () => process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/friendly-fire'
export async function connect(url = uri()) {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 3000 })
  await Promise.all([Users.init(), Matches.init(), Stats.init()])
}
export const zero = (): Stat => ({ played: 0, wins: 0, draws: 0, losses: 0, high: 0, last: 0 })
export const guest = (name: string, avatar: number): User => ({
  id: randomUUID(),
  name,
  avatar,
  achievements: [],
  prefs: { sound: true, appearance: 'Midnight' },
})
export function summarize(id: string, results: Result[]) {
  const total = zero(),
    games: Partial<Record<Id, Stat>> = {},
    badges = new Set<string>()
  let streak = 0
  for (const r of results) {
    const me = r.players.find((p) => p.id === id)!
    const won = r.winners.includes(id)
    for (const s of [total, (games[r.game] ??= zero())]) {
      s.played++
      s.high = Math.max(s.high, me.points)
      s.last = r.completed
      if (won) s.wins++
      else if (!r.winners.length) s.draws++
      else s.losses++
    }
    streak = won ? streak + 1 : 0
    if (won) badges.add('First Victory')
    if (streak >= 5) badges.add('Winning Streak')
    me.badges.forEach((b) => badges.add(b))
  }
  if (Object.keys(games).length === ids.length) badges.add('Game Explorer')
  return { total, games, achievements: [...badges] }
}
// Matches are the immutable source. Rebuilding the small single-host
// projections makes replay after an interrupted write safe and idempotent.
export class Repository {
  private users = new Map<string, User>()
  private results = new Map<string, Result>()
  private chain: Promise<void> = Promise.resolve()
  constructor(public memory = false) {}
  async create(name: string, avatar: number) {
    const u = guest(name, avatar)
    if (this.memory) this.users.set(u.id, u)
    else await Users.create({ ...u, ...zero() })
    return u
  }
  async user(id: string): Promise<User | null> {
    if (this.memory) return this.users.get(id) ?? null
    return Users.findOne({ id }, 'id name avatar prefs achievements -_id').lean<User>()
  }
  async update(id: string, data: Partial<User>) {
    if (this.memory) Object.assign(this.users.get(id)!, data)
    else {
      await Users.updateOne({ id }, { $set: data })
      if (data.name)
        await Stats.updateMany({ id }, { $set: { name: data.name, avatar: data.avatar } })
    }
    return this.user(id)
  }
  async history(id: string): Promise<Result[]> {
    if (this.memory)
      return [...this.results.values()].filter((r) => r.players.some((p) => p.id === id))
    return Matches.find({ 'players.id': id }, { _id: 0 })
      .sort({ completed: 1, _id: 1 })
      .lean<Result[]>()
  }
  async leaderboard(game?: Id): Promise<Entry[]> {
    if (!this.memory) {
      const fields = 'id name avatar played wins losses draws high last -_id'
      if (game)
        return Stats.find({ game }, fields)
          .sort({ wins: -1, played: 1, id: 1 })
          .limit(100)
          .lean<Entry[]>()
      return Users.find({ played: { $gt: 0 } }, fields)
        .sort({ wins: -1, played: 1, id: 1 })
        .limit(100)
        .lean<Entry[]>()
    }
    const rows = await Promise.all(
      [...this.users.values()].map(async ({ id, name, avatar }) => {
        const r = summarize(id, await this.history(id))
        return { id, name, avatar, ...(game ? (r.games[game] ?? zero()) : r.total) }
      }),
    )
    return rows
      .filter((r) => r.played)
      .sort((a, b) => b.wins - a.wins || a.played - b.played)
      .slice(0, 100)
  }
  record(r: Result) {
    const work = this.chain.then(async () => {
      if (this.memory) this.results.set(r.id, this.results.get(r.id) ?? r)
      else await Matches.updateOne({ id: r.id }, { $setOnInsert: r }, { upsert: true })
      for (const { id } of r.players) {
        const { total, games, achievements } = summarize(id, await this.history(id))
        if (this.memory) {
          const u = this.users.get(id)
          if (u) u.achievements = achievements
          continue
        }
        const u = await Users.findOneAndUpdate(
          { id },
          { $set: { ...total, achievements } },
          { new: true },
        )
        if (u)
          await Stats.updateOne(
            { id, game: r.game },
            { $set: { ...games[r.game], name: u.name, avatar: u.avatar } },
            { upsert: true },
          )
      }
    })
    this.chain = work.catch(() => {})
    return work
  }
  flushed() {
    return this.chain
  }
}
