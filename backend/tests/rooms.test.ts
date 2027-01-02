import { afterEach, beforeEach, expect, it } from 'vitest'
import request from 'supertest'
import { io, type Socket } from 'socket.io-client'
import { type AddressInfo } from 'node:net'
import { createApp } from '../src/app'
import { codeFor } from '../src/rooms'
import { Repository } from '../src/db'
import type { RoomView, User } from '@ff/shared'
let server: ReturnType<typeof createApp>, url: string
const clients: Socket[] = []
type Player = { s: Socket; user: User; token: string; room: RoomView | null }
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
beforeEach(async () => {
  server = createApp(new Repository(true))
  await new Promise<void>((resolve) => server.http.listen(0, '127.0.0.1', resolve))
  url = 'http://127.0.0.1:' + (server.http.address() as AddressInfo).port
})
afterEach(async () => {
  clients.splice(0).forEach((s) => s.disconnect())
  server.rooms.stop()
  await server.io.close()
})
async function connect(name: string, old?: Player) {
  const { user, token } =
    old ??
    (await request(server.app).post('/api/guests').send({ name, avatar: 3 }).expect(201)).body.data
  const s = io(url, {
    auth: { token },
    forceNew: true,
    transports: ['websocket'],
    reconnection: false,
  })
  clients.push(s)
  const player: Player = { s, user, token, room: null }
  s.on('room-data', (r) => (player.room = r))
  await new Promise<void>((resolve, reject) => {
    s.once('room-data', () => resolve())
    s.once('connect_error', reject)
  })
  return player
}
async function emit(p: Player, e: string, body: unknown = {}, ok = true) {
  const ack = await p.s.timeout(2000).emitWithAck(e, body)
  expect(ack.ok, e + ': ' + ack.error).toBe(ok)
}
async function pair(game = 'ttt') {
  const a = await connect('Red'),
    b = await connect('Blue')
  await emit(a, 'create-room', { game, capacity: 2, settings: {} })
  const code = a.room!.code
  await emit(b, 'join-room', { code })
  return { a, b, code }
}
async function start(a: Player, b: Player) {
  for (const p of [a, b]) await emit(p, 'player-ready', { ready: true })
  await emit(a, 'start-game')
  await emit(b, 'get-room')
}
function action(p: Player, at: number) {
  return { matchId: p.room!.matchId, seq: p.room!.seq, action: { at } }
}
it('generates unique room codes and validates API access and Socket.IO credentials', async () => {
  const used = new Map<string, boolean>()
  for (let i = 0; i < 5000; i++) {
    const c = codeFor(used)
    expect(c).toMatch(/^[A-Z0-9]{6}$/)
    used.set(c, true)
  }
  expect(used.size).toBe(5000)
  await request(server.app).get('/api/health').expect(200)
  await request(server.app).get('/api/games/chess').expect(200)
  await request(server.app).get('/api/users/me').expect(401)
  await request(server.app).post('/api/guests').send({ name: '<script>', avatar: 1 }).expect(400)
  const a = await connect('Red')
  await expect(connect('Red', a)).rejects.toThrow('already active')
  await expect(connect('Red', { ...a, token: a.token + 'x' })).rejects.toThrow('expired')
})
it('enforces settings, membership, readiness, capacity, start and host transfer', async () => {
  const { a, b, code } = await pair(),
    c = await connect('Gold')
  await emit(c, 'join-room', { code }, false)
  await emit(c, 'create-room', { game: 'ttt', capacity: 3, settings: {} }, false)
  await emit(c, 'create-room', { game: 'four', capacity: 2, settings: { rounds: 2 } }, false)
  await emit(c, 'create-room', { game: 'four', capacity: 2, settings: {} })
  expect(c.room!.code).not.toBe(code)
  await emit(c, 'join-room', { code }, false)
  await emit(b, 'start-game', {}, false)
  await emit(a, 'start-game', {}, false)
  await emit(b, 'player-ready', { ready: 'yes' }, false)
  await emit(a, 'update-room-settings', { capacity: 2, settings: { rounds: 3 } })
  await emit(a, 'leave-room')
  await emit(b, 'get-room')
  expect(b.room!.host).toBe(b.user.id)
  expect(c.room!.players).toHaveLength(1)
  await emit(b, 'leave-room')
  expect(server.rooms.rooms.size).toBe(1)
})
it('rejects stale, duplicate and illegal moves, saves once and requires unanimous rematch', async () => {
  const { a, b } = await pair()
  await start(a, b)
  await emit(b, 'make-move', action(b, 1), false)
  const first = action(a, 0)
  await emit(a, 'make-move', first)
  await emit(a, 'make-move', first, false)
  for (const [i, at] of [3, 1, 4, 2].entries()) {
    const p = i % 2 ? a : b
    await emit(p, 'get-room')
    await emit(p, 'make-move', action(p, at))
  }
  await emit(b, 'get-room')
  expect(b.room!.gameView!.winners).toEqual([0])
  await server.repo.flushed()
  const rows = await server.repo.history(a.user.id)
  expect(rows).toHaveLength(1)
  await server.repo.record(rows[0])
  expect(await server.repo.history(a.user.id)).toHaveLength(1)
  const auth = { Authorization: 'Bearer ' + a.token }
  expect(
    (await request(server.app).get('/api/users/me/stats').set(auth)).body.data.total.wins,
  ).toBe(1)
  expect((await request(server.app).get('/api/leaderboards/ttt')).body.data[0].id).toBe(a.user.id)
  await emit(a, 'request-rematch')
  expect(a.room!.status).toBe('FINISHED')
  await emit(b, 'respond-rematch', { accept: false })
  await emit(a, 'request-rematch')
  await emit(b, 'respond-rematch', { accept: true })
  expect(b.room!.status).toBe('PLAYING')
  expect(b.room!.players[0].score).toBe(3)
  expect(b.room!.gameView!.points).toEqual([0, 0])
  await emit(a, 'make-move', first, false)
})
it('pauses the board, authenticates reconnect, and forfeits after grace', async () => {
  const { a, b } = await pair()
  await start(a, b)
  b.s.disconnect()
  await sleep(100)
  expect(a.room!.paused).toBe(true)
  const next = await connect('Blue', b)
  expect(next.room!.paused).toBe(false)
  expect(next.room!.players).toHaveLength(2)
  server.rooms.grace = 50
  next.s.disconnect()
  await sleep(250)
  expect(a.room!.status).toBe('FINISHED')
  expect(a.room!.gameView!.winners).toEqual([0])
})
it('simultaneous answers use individual sequence numbers and personalized views', async () => {
  const { a, b } = await pair('hands')
  await start(a, b)
  await emit(a, 'submit-choice', action(a, 1))
  await emit(b, 'get-room')
  expect(b.room!.gameView!.board).toMatchObject({ choices: [3, -1] })
  await emit(b, 'submit-choice', action(b, 0))
  expect(b.room!.gameView!.board).toMatchObject({ choices: [1, 0] })
})

it('guards quick rooms, invalidates readiness on edit and rejects stale quiz answers', async () => {
  const { a, b } = await pair('quiz')
  await emit(
    a,
    'update-room-settings',
    { capacity: 4, settings: { category: 'Quick Mix', difficulty: 'Hard' } },
    false,
  )
  await emit(a, 'player-ready', { ready: true })
  await emit(a, 'update-room-settings', { capacity: 4, settings: { timer: 10 } })
  expect(a.room!.players.every((p) => !p.ready)).toBe(true)
  await start(a, b)
  expect(a.room!.capacity).toBe(4)
  expect(a.room!.gameView?.board).toEqual(b.room!.gameView?.board)
  const first = action(a, 0)
  await emit(a, 'submit-answer', first)
  await emit(a, 'submit-answer', first, false)
  await emit(b, 'get-room')
  expect(b.room!.gameView?.board).not.toHaveProperty('answer')
  await emit(b, 'submit-answer', action(b, 1))
  expect(b.room!.gameView?.phase).toBe('Reveal')
  await emit(a, 'get-room')
  expect(a.room!.gameView?.board).toHaveProperty('explanation')
})
it('accepts ten unique guests using the same avatar and rejects an eleventh seat', async () => {
  const a = await connect('Ranger')
  await emit(a, 'create-room', { game: 'quiz', capacity: 10, settings: {} })
  const people = [a]
  for (let i = 1; i <= 10; i++) {
    const p = await connect('Ranger ' + i)
    await emit(p, 'join-room', { code: a.room!.code }, i < 10)
    if (i < 10) people.push(p)
  }
  for (const p of people) await emit(p, 'player-ready', { ready: true })
  await emit(a, 'start-game')
  expect(a.room!.players).toHaveLength(10)
  expect(a.room!.gameView?.phase).toBe('Answer')
})
