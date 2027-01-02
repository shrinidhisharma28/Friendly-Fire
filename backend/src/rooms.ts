import { randomInt, randomUUID } from 'node:crypto'
import { Server, Socket } from 'socket.io'
import { z } from 'zod'
import {
  games,
  gameId,
  defaults,
  moveSchema,
  type RoomView,
  type Player,
  type User,
  type Result,
  type Settings,
  type Id,
} from '@ff/shared'
import { registry } from './games'
import { check, RuleError, type Game } from './games/base'
import { Repository } from './db'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function codeFor(used: Map<string, unknown>) {
  let c = ''
  do {
    c = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
  } while (used.has(c))
  return c
}
const empty = z.object({}).strict()
const setup = z
  .object({
    capacity: z.number().int().min(2).max(10),
    settings: z.record(z.union([z.number(), z.string()])),
  })
  .strict()
const move = z
  .object({ matchId: z.string().uuid(), seq: z.number().int(), action: moveSchema })
  .strict()
const schemas = {
  'create-room': setup.extend({ game: gameId }),
  'join-room': z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{6}$/),
      game: gameId.optional(),
    })
    .strict(),
  'update-room-settings': setup,
  'leave-room': empty,
  'get-room': empty,
  'reconnect-player': empty,
  'player-ready': z.object({ ready: z.boolean() }).strict(),
  'start-game': empty,
  'make-move': move,
  'submit-answer': move,
  'submit-choice': move,
  'roll-dice': move,
  'send-message': z.object({ text: z.string().trim().min(1).max(240) }).strict(),
  'request-rematch': empty,
  'respond-rematch': z.object({ accept: z.boolean() }).strict(),
  'return-to-waiting': empty,
}
type Event = keyof typeof schemas
type Room = Omit<RoomView, 'gameView' | 'seq' | 'paused'> & {
  id: string
  min: number
  max: number
  created: number
  last: number
  engine: Game | null
  versions: number[]
  lastQuiz?: string[]
}
const member = (u: User): Player => ({
  id: u.id,
  name: u.name,
  avatar: u.avatar,
  joined: Date.now(),
  score: 0,
  online: true,
  ready: false,
})
function configure(id: Id, c: number, s: Settings) {
  const def = games[id]
  check(c <= def.max, 'Invalid capacity.')
  for (const [k, v] of Object.entries(s))
    check(Object.hasOwn(def.options, k) && def.options[k].includes(v), 'Invalid settings.')
  const merged = { ...defaults(id), ...s }
  if (id === 'quiz' && merged.category === 'Quick Mix')
    check(merged.difficulty === 'Easy', 'Quick Mix uses Easy difficulty.')
  return merged
}
export class Rooms {
  rooms = new Map<string, Room>()
  byUser = new Map<string, Room>()
  sockets = new Map<string, Socket>()
  private lost = new Map<string, number>()
  private timer: NodeJS.Timeout
  private pending = new Map<string, Result>()
  private writing = new Set<string>()
  constructor(
    public io: Server,
    public repo: Repository,
    public grace = Number(process.env.RECONNECT_TIMEOUT_SECONDS || 60) * 1000,
    public expiry = Number(process.env.ROOM_EXPIRY_MINUTES || 30) * 60000,
  ) {
    this.timer = setInterval(() => this.tick(), 50)
    this.timer.unref()
  }
  stop() {
    clearInterval(this.timer)
  }
  attach(s: Socket, u: User) {
    const id = u.id
    if (this.sockets.has(id)) {
      s.emit('error-message', 'Session already active in another tab.')
      s.disconnect()
      return
    }
    this.sockets.set(id, s)
    this.lost.delete(id)
    const r = this.byUser.get(id)
    if (r) {
      const p = r.players.find((p) => p.id === id)!
      p.online = true
      if (r.players.every((p) => p.online)) r.engine?.resume()
      this.message(r, p.name + ' reconnected.')
      this.send(r, 'player-reconnected')
    } else s.emit('room-data', null)
    let count = 0,
      last = 0,
      chatAt = 0
    let sampled = 0
    s.on('latency', (cb) => {
      if (typeof cb === 'function' && Date.now() - sampled > 500) {
        sampled = Date.now()
        cb()
      }
    })
    for (const event of Object.keys(schemas) as Event[])
      s.on(event, (body: unknown, ack: unknown) => {
        const reply = typeof ack === 'function' ? ack : () => {}
        try {
          check(this.sockets.get(id) === s, 'Session expired.')
          const now = Date.now()
          if (now - last >= 1000) {
            last = now
            count = 0
          }
          check(++count <= 24, 'Slow down a little.')
          if (event === 'send-message') {
            check(now - chatAt >= 650, 'Wait before sending another message.')
            chatAt = now
          }
          const parsed = schemas[event].safeParse(body)
          check(
            parsed.success,
            event === 'join-room' ? 'Enter a six-character code.' : 'Invalid request.',
          )
          this.handle(event, u, parsed.data)
          reply({ ok: true })
        } catch (e) {
          const error = e instanceof RuleError ? e.message : 'Action failed. Try again.'
          if (!(e instanceof RuleError)) console.error(e)
          s.emit('error-message', error)
          reply({ ok: false, error })
        }
      })
    s.on('disconnect', () => {
      if (this.sockets.get(id) !== s) return
      this.sockets.delete(id)
      const room = this.byUser.get(id)
      if (!room) return
      const p = room.players.find((p) => p.id === id)!
      p.online = false
      this.lost.set(id, Date.now() + this.grace)
      room.engine?.pause()
      this.message(room, p.name + ' disconnected. Seat reserved for ' + this.grace / 1000 + 's.')
      this.send(room, 'player-disconnected')
    })
  }
  message(r: Room, text: string, p?: Player) {
    const m = { text, time: Date.now(), name: p?.name, avatar: p?.avatar }
    r.chat.push(m)
    if (r.chat.length > 50) r.chat.shift()
    this.notice(r, 'chat-message', m)
  }
  notice(r: Room, event: string, body: unknown = { code: r.code }) {
    for (const p of r.players) if (!p.departed) this.sockets.get(p.id)?.emit(event, body)
  }
  view(r: Room, index: number): RoomView {
    const {
      code,
      game,
      settings,
      host,
      capacity,
      players,
      status,
      revision,
      matchId,
      chat,
      votes,
    } = r
    return {
      code,
      game,
      host,
      capacity,
      settings,
      players,
      status,
      revision,
      matchId,
      chat,
      votes,
      seq: r.versions[index] ?? 0,
      paused: !!r.engine?.pausedAt,
      gameView: r.engine?.view(index) ?? null,
    }
  }
  send(r: Room, event = 'room-updated') {
    if (!r.engine)
      r.status =
        r.players.length >= r.min && r.players.every((p) => p.online && p.ready)
          ? 'READY'
          : 'WAITING'
    r.revision++
    if (!r.engine || r.status === 'FINISHED') r.last = Date.now()
    r.players.forEach((p, i) => {
      if (p.departed || !p.online) return
      const s = this.sockets.get(p.id)
      if (!s) return
      s.emit('room-data', this.view(r, i))
      if (event !== 'room-data') s.emit(event, { revision: r.revision, code: r.code })
    })
  }
  handle(e: Event, u: User, data: z.infer<(typeof schemas)[Event]>) {
    const id = u.id,
      s = this.sockets.get(id)!,
      r = this.byUser.get(id)
    if (e === 'create-room' && 'game' in data && 'capacity' in data) {
      check(!r, 'Leave your current room first.')
      const { game, capacity } = data,
        settings = configure(game, capacity, data.settings),
        code = codeFor(this.rooms)
      const room: Room = {
        id: randomUUID(),
        created: Date.now(),
        last: Date.now(),
        min: 2,
        max: games[game].max,
        host: id,
        settings,
        code,
        game,
        capacity,
        players: [member(u)],
        engine: null,
        revision: 0,
        versions: [],
        status: 'WAITING',
        votes: [],
        chat: [],
        matchId: '',
      }
      this.rooms.set(code, room)
      this.byUser.set(id, room)
      this.message(room, u.name + ' created the room.')
      this.send(room, 'room-created')
      return
    }
    if (e === 'join-room' && 'code' in data) {
      check(!r, 'Leave your current room first.')
      const dest = this.rooms.get(data.code)
      check(dest, 'Room not found.')
      check(!data.game || data.game === dest.game, 'This code belongs to another game.')
      check(!dest.engine, 'Match already started.')
      check(dest.players.length < dest.capacity, 'Room is full.')
      check(
        !dest.players.some((p) => p.name.toLowerCase() === u.name.toLowerCase()),
        'Name taken in this room. Change it in your profile.',
      )
      dest.players.push(member(u))
      this.byUser.set(id, dest)
      this.message(dest, u.name + ' joined.')
      s.emit('room-joined', { code: dest.code })
      return this.send(dest, 'player-joined')
    }
    if (e === 'get-room' || e === 'reconnect-player') {
      s.emit(
        'room-data',
        r
          ? this.view(
              r,
              r.players.findIndex((p) => p.id === id),
            )
          : null,
      )
      return
    }
    check(r, 'Join a room first.')
    const i = r.players.findIndex((p) => p.id === id && !p.departed)
    check(i >= 0)
    const p = r.players[i]
    if (e === 'leave-room') return this.remove(r, id)
    if (e === 'send-message' && 'text' in data) {
      const msg =
        process.env.FILTER_CHAT === 'false'
          ? data.text
          : data.text.replace(/\b(fuck|shit|bitch|asshole)\b/gi, '••••')
      this.message(r, msg, p)
      r.last = Date.now()
      return
    }
    if (!r.engine) {
      if (e === 'player-ready' && 'ready' in data) {
        p.ready = data.ready
        return this.send(r)
      }
      check(r.host === id, 'Only the host can do that.')
      if (e === 'update-room-settings' && 'capacity' in data) {
        check(data.capacity >= r.players.length, 'Seats already occupied.')
        r.settings = configure(r.game, data.capacity, data.settings)
        r.capacity = data.capacity
        r.players.forEach((p) => (p.ready = false))
        this.message(r, 'Settings changed. Please ready up again.')
        return this.send(r)
      }
      check(e === 'start-game' && r.status === 'READY', 'All players must be ready.')
      return this.start(r)
    }
    if (r.status === 'FINISHED') {
      if (e === 'return-to-waiting') {
        r.players = r.players.filter((p) => !p.departed)
        r.engine = null
        r.votes = []
        r.matchId = ''
        r.versions = []
        return this.send(r)
      }
      check(e === 'request-rematch' || e === 'respond-rematch', 'Match already finished.')
      check(
        r.players.every((p) => p.online && !p.departed),
        'Return to the waiting room to change players.',
      )
      if ('accept' in data && !data.accept) {
        r.votes = []
        this.message(r, p.name + ' declined the rematch.')
        return this.send(r)
      }
      check(!r.votes.includes(id), 'Already voted.')
      r.votes.push(id)
      if (r.votes.length === r.players.length) return this.start(r, true)
      return this.send(r, 'rematch-requested')
    }
    check(
      'action' in data && data.matchId === r.matchId && data.seq === r.versions[i],
      'Outdated action. Try again.',
    )
    const g = r.engine,
      phase = g.phase,
      turn = g.turn
    g.action(i, data.action)
    r.last = Date.now()
    if (g.turn !== -1 || g.phase !== phase || g.winners) r.versions = r.versions.map((x) => x + 1)
    else r.versions[i]++
    this.changed(r, turn, phase)
  }
  start(r: Room, rematch = false) {
    if (r.game === 'quiz') {
      const quiz = new registry.quiz(r.players.length, r.settings, r.lastQuiz)
      r.lastQuiz = quiz.questionIds
      r.engine = quiz
    } else r.engine = new registry[r.game](r.players.length, r.settings)
    r.matchId = randomUUID()
    r.votes = []
    r.versions = r.players.map(() => 0)
    r.last = Date.now()
    r.status = 'PLAYING'
    r.players.forEach((p) => (p.ready = false))
    this.message(r, rematch ? 'Rematch started.' : 'Match started.')
    this.send(r, rematch ? 'rematch-started' : 'game-started')
  }
  changed(r: Room, turn: number, phase: string) {
    const g = r.engine!
    if (g.turn !== turn) this.notice(r, 'turn-changed', { turn: g.turn })
    if (g.phase === 'Reveal' && phase !== 'Reveal')
      this.notice(r, 'round-completed', { round: g.round })
    if (g.winners) this.complete(r)
    this.notice(r, 'scoreboard-updated', g.points)
    this.send(r, g.winners ? 'game-over' : 'game-updated')
  }
  complete(r: Room) {
    if (r.status !== 'PLAYING') return
    const g = r.engine!,
      winners = g.winners!.map((i) => r.players[i].id)
    r.status = 'FINISHED'
    const players = r.players.map(({ id, name, avatar }, i) => {
      r.players[i].score += g.points[i]
      return { id, name, avatar, points: g.points[i], badges: g.badges[i] }
    })
    const result: Result = {
      id: r.matchId,
      roomId: r.id,
      game: r.game,
      players,
      winners,
      reason: g.reason,
      duration: g.view(0).elapsed,
      completed: Date.now(),
      status: 'FINISHED',
    }
    this.pending.set(result.id, result)
    this.persist(result)
    this.message(r, 'Match complete · ' + g.reason)
  }
  persist(result: Result) {
    if (this.writing.has(result.id)) return
    this.writing.add(result.id)
    this.repo
      .record(result)
      .then(() => this.pending.delete(result.id))
      .catch(() => {
        console.warn('Match save delayed. Retrying.')
        for (const r of this.rooms.values())
          if (r.matchId === result.id)
            this.notice(r, 'error-message', 'Saving delayed. Retrying automatically.')
      })
      .finally(() => this.writing.delete(result.id))
  }
  remove(r: Room, id: string) {
    const i = r.players.findIndex((p) => p.id === id),
      p = r.players[i]
    if (r.status === 'PLAYING') {
      r.engine!.forfeit(i)
      this.complete(r)
      this.notice(r, 'game-over')
    }
    this.byUser.delete(id)
    this.lost.delete(id)
    this.sockets.get(id)?.emit('room-data', null)
    p.online = false
    p.departed = true
    r.votes = []
    if (!r.engine) r.players.splice(i, 1)
    const remaining = r.players.filter((a) => !a.departed)
    if (!remaining.length) {
      r.status = 'CLOSED'
      this.rooms.delete(r.code)
      return
    }
    this.message(r, p.name + ' left.')
    if (id === r.host) {
      const host = remaining.find((x) => x.online) ?? remaining[0]
      r.host = host.id
      this.message(r, host.name + ' is now host.')
      this.notice(r, 'host-changed', { id: r.host })
    }
    this.send(r, 'player-left')
  }
  private lastRetry = 0
  tick() {
    const now = Date.now()
    if (now - this.lastRetry > 10000) {
      this.lastRetry = now
      this.pending.forEach((r) => this.persist(r))
    }
    for (const [id, until] of this.lost)
      if (now >= until) {
        const r = this.byUser.get(id)
        if (r) this.remove(r, id)
      }
    for (const r of this.rooms.values()) {
      if (now - r.last > this.expiry) {
        r.status = 'CLOSED'
        this.notice(r, 'room-closed')
        for (const p of r.players)
          if (!p.departed) {
            this.byUser.delete(p.id)
            this.lost.delete(p.id)
            this.sockets.get(p.id)?.emit('room-data', null)
          }
        this.rooms.delete(r.code)
        continue
      }
      const g = r.engine
      if (!g || g.pausedAt || g.winners || !g.deadline || g.remaining() !== 0) continue
      const { turn, phase } = g
      g.timeout()
      r.versions = r.versions.map((x) => x + 1)
      this.notice(r, 'timer-updated')
      this.changed(r, turn, phase)
    }
  }
}
