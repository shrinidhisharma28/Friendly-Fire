import express, { type ErrorRequestHandler } from 'express'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import helmet from 'helmet'
import cors from 'cors'
import { rateLimit } from 'express-rate-limit'
import { Server } from 'socket.io'
import { z } from 'zod'
import { identity, preferences, games, gameId, type User } from '@ff/shared'
import { Repository, connected, summarize } from './db'
import { Rooms } from './rooms'
export function createApp(repo = new Repository()) {
  const app = express(),
    http = createServer(app)
  const allowed = [
    process.env.CLIENT_URL || 'http://localhost:5173',
    'http://localhost:' + (process.env.PORT || 5000),
    'http://127.0.0.1:' + (process.env.PORT || 5000),
    'http://127.0.0.1:5173',
  ]
  const opts = { origin: allowed }
  const io = new Server(http, {
    cors: opts,
    maxHttpBufferSize: 8192,
    allowRequest: (req, cb) =>
      cb(null, !req.headers.origin || allowed.includes(req.headers.origin)),
  })
  const rooms = new Rooms(io, repo)
  const env = process.env.SESSION_SECRET
  const secret =
    env && env !== 'replace-with-a-secure-random-secret' ? env : randomBytes(32).toString('hex')
  if (process.env.NODE_ENV === 'production' && (secret !== env || secret.length < 32))
    throw Error('Set a strong SESSION_SECRET (32+ characters) for production.')
  const sign = (data: string) => createHmac('sha256', secret).update(data).digest('base64url')
  const token = (id: string) => {
    const data = id + '.' + (Date.now() + 30 * 86400000)
    return data + '.' + sign(data)
  }
  async function authorize(raw: unknown) {
    if (typeof raw !== 'string' || raw.length > 180) return null
    const [id, until, sig, ...extra] = raw.split('.')
    if (!sig || extra.length || !(Number(until) > Date.now())) return null
    const expected = Buffer.from(sign(id + '.' + until)),
      got = Buffer.from(sig)
    if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null
    return repo.user(id)
  }
  const attempts = new Map<string, number[]>()
  io.use(async (s, next) => {
    const key = s.handshake.address,
      now = Date.now()
    const times = (attempts.get(key) || []).filter((t) => now - t < 60000)
    if (times.length >= 90) return next(Error('Too many connections. Wait a minute.'))
    attempts.set(key, [...times, now])
    if (attempts.size > 10000) attempts.delete(attempts.keys().next().value!)
    try {
      const user = await authorize(s.handshake.auth.token)
      if (!user) return next(Error('Session expired.'))
      if (rooms.sockets.has(user.id)) return next(Error('Session already active in another tab.'))
      s.data.user = user
      next()
    } catch {
      next(Error('Storage unavailable.'))
    }
  })
  io.on('connection', (s) => rooms.attach(s, s.data.user))
  io.on('close', () => rooms.stop())
  http.on('close', () => rooms.stop())
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'connect-src': ["'self'", ...allowed, ...allowed.map((x) => x.replace(/^http/, 'ws'))],
        },
      },
      strictTransportSecurity: process.env.NODE_ENV === 'production',
      crossOriginEmbedderPolicy: false,
    }),
    cors(opts),
    express.json({ limit: '8kb' }),
  )
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests.' },
    }),
  )
  app.get('/api/health', (_, res) =>
    res
      .status(repo.memory || connected() ? 200 : 503)
      .json({ data: { storage: repo.memory ? 'memory' : connected() ? 'mongodb' : 'offline' } }),
  )
  app.get('/api/games', (_, res) => res.json({ data: games }))
  app.get('/api/games/:id', (req, res) => {
    const p = gameId.safeParse(req.params.id)
    if (!p.success) return res.status(404).json({ error: 'Unknown game.' })
    res.json({ data: games[p.data] })
  })
  app.get(['/api/leaderboards', '/api/leaderboards/:id'], async (req, res) => {
    const id = (req.params as { id?: string }).id
    if (id && !gameId.safeParse(id).success) return res.status(404).json({ error: 'Unknown game.' })
    await repo.flushed()
    res.json({ data: await repo.leaderboard(id ? gameId.parse(id) : undefined) })
  })
  app.post('/api/guests', async (req, res) => {
    const p = identity.safeParse(req.body)
    if (!p.success)
      return res
        .status(400)
        .json({ error: 'Choose a name with 2–18 letters, digits, spaces, hyphens or underscores.' })
    const user = await repo.create(p.data.name, p.data.avatar)
    res.status(201).json({ data: { user, token: token(user.id) } })
  })
  app.use('/api/users', async (req, res, next) => {
    await repo.flushed()
    const u = await authorize(req.headers.authorization?.replace(/^Bearer /, ''))
    if (!u) return res.status(401).json({ error: 'Session expired.' })
    res.locals.user = u
    next()
  })
  app.get('/api/users/me', (_, res) => res.json({ data: res.locals.user }))
  app.patch('/api/users/me', async (req, res) => {
    const parsed = z
      .union([identity, z.object({ prefs: preferences }).strict()])
      .safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Invalid profile settings.' })
    const u: User = res.locals.user
    if ('name' in parsed.data && rooms.byUser.has(u.id))
      return res.status(409).json({ error: 'Leave the room to change your name.' })
    const data = await repo.update(u.id, parsed.data)
    const socket = rooms.sockets.get(u.id)
    if (socket) Object.assign(socket.data.user, data)
    res.json({ data })
  })
  app.get('/api/users/me/matches', async (_, res) =>
    res.json({ data: (await repo.history(res.locals.user.id)).reverse().slice(0, 100) }),
  )
  app.get('/api/users/me/stats', async (_, res) => {
    const { id } = res.locals.user
    res.json({ data: summarize(id, await repo.history(id)) })
  })
  app.use('/api', (_, res) => res.status(404).json({ error: 'Not found.' }))
  const root = resolve('frontend/dist')
  app.use(express.static(root))
  // Keep the SPA fallback relative to the build root, even in a hidden workspace.
  app.get('/{*path}', (_, res) => res.sendFile('index.html', { root }))
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    const bad = err.status === 400 || err.status === 413
    res
      .status(bad ? err.status : 503)
      .json({ error: bad ? 'Invalid request.' : 'Service unavailable. Please retry shortly.' })
  }
  app.use(errors)
  return { app, http, io, rooms, repo }
}
