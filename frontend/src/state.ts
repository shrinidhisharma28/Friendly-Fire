import { create } from 'zustand'
import { io } from 'socket.io-client'
import toast from 'react-hot-toast'
import type { User, RoomView, Message, Action } from '@ff/shared'
export const socket = io(import.meta.env.VITE_SOCKET_URL || location.origin, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
})
type State = {
  me: User | null
  connection: 'restoring' | 'connecting' | 'connected' | 'lost' | 'guest'
  online: boolean
  room: RoomView | null
  ready: boolean
  latency: number
  sound: boolean
  received: number
}
export const useStore = create<State>(() => ({
  me: null,
  connection: localStorage.session ? 'restoring' : 'guest',
  online: false,
  room: null,
  ready: false,
  latency: 0,
  sound: localStorage.sound !== 'off',
  received: 0,
}))
const update = useStore.setState,
  get = useStore.getState
let ctx: AudioContext | undefined
export function tone(key: 'click' | 'move' | 'warning' | 'win' | 'loss' | 'chat') {
  if (
    !navigator.userActivation?.hasBeenActive ||
    document.hidden ||
    !get().sound ||
    !window.AudioContext
  )
    return
  try {
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {})
      return
    }
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      now = ctx.currentTime
    const [f, end, d] = {
      click: [520, 320, 0.04],
      move: [320, 630, 0.1],
      warning: [900, 880, 0.12],
      win: [430, 1300, 0.45],
      loss: [290, 90, 0.45],
      chat: [600, 790, 0.13],
    }[key]
    o.frequency.setValueAtTime(f, now)
    o.frequency.exponentialRampToValueAtTime(end, now + d)
    g.gain.setValueAtTime(0.06, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + d)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(now + d)
  } catch {
    /* Audio is optional on restricted devices. */
  }
}
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
): Promise<T> {
  const response = await fetch((import.meta.env.VITE_API_URL || '') + '/api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (localStorage.session || ''),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  })
  const obj = await response.json()
  if (response.status === 401) {
    localStorage.removeItem('session')
    socket.disconnect()
    update({ me: null, room: null, online: false, connection: 'guest' })
  }
  if (!response.ok) throw Error(obj.error || 'Service unavailable.')
  return obj.data
}
export const failure = (e: unknown) =>
  toast.error(
    e instanceof Error && e.message !== 'Failed to fetch'
      ? e.message
      : 'Server unavailable. Please try again.',
  )
export function login(me: User, token?: string) {
  if (token) localStorage.session = token
  localStorage.sound = me.prefs.sound ? 'on' : 'off'
  document.body.dataset.theme = me.prefs.appearance
  update({ me, sound: me.prefs.sound })
  if (!socket.connected) {
    update({ connection: 'connecting' })
    socket.auth = { token: localStorage.session }
    socket.connect()
  }
}
export async function prefs(data: Partial<User['prefs']>) {
  const me = get().me
  if (data.sound !== undefined) {
    localStorage.sound = data.sound ? 'on' : 'off'
    update({ sound: data.sound })
  }
  if (me)
    try {
      login(await api<User>('users/me', { prefs: { ...me.prefs, ...data } }, 'PATCH'))
    } catch (e) {
      failure(e)
    }
}
export function send(event: string, body: unknown = {}): Promise<boolean> {
  if (!socket.connected) {
    toast.error('Connection unavailable. Reconnecting…')
    socket.connect()
    return Promise.resolve(false)
  }
  return new Promise((resolve) =>
    socket.timeout(6000).emit(event, body, (err: Error | null, ack: { ok: boolean }) => {
      if (err) toast.error('Server did not respond.')
      resolve(!err && ack?.ok)
    }),
  )
}
export function act(action: Action) {
  const r = get().room
  if (!r) return
  const event =
    action.kind === 'roll'
      ? 'roll-dice'
      : r.game === 'quiz'
        ? 'submit-answer'
        : r.game === 'hands'
          ? 'submit-choice'
          : 'make-move'
  return send(event, { matchId: r.matchId, seq: r.seq, action })
}
export function initialize() {
  function click(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('button,a')) tone('click')
  }
  document.addEventListener('click', click)
  function visibility() {
    document.body.classList.toggle('hiddenTab', document.hidden)
  }
  document.addEventListener('visibilitychange', visibility)
  visibility()
  function latency() {
    if (socket.connected) {
      const t = performance.now()
      socket.timeout(3000).emit('latency', (err: Error | null) => {
        if (!err) update({ latency: Math.round(performance.now() - t) })
      })
    }
  }
  const ping = setInterval(latency, 10000)
  socket.on('connect', () => {
    latency()
  })
  socket.on('disconnect', () => update({ online: false, connection: 'lost' }))
  socket.on('connect_error', (e) => {
    update({ online: false, connection: 'lost' })
    if (!socket.active) toast.error(e.message, { id: 'connection' })
  })
  socket.on('error-message', (e) => toast.error(e))
  socket.on('room-closed', () => toast.error('Room expired.'))
  socket.on('chat-message', (m: Message) => {
    const r = get().room
    if (r) {
      update({ room: { ...r, chat: [...r.chat, m].slice(-50) } })
      if (m.name && m.name !== get().me?.name) tone('chat')
    }
  })
  socket.on('room-data', (room: RoomView | null) => {
    const old = get().room
    // Wait for the initial room snapshot before routing a returning player.
    update({ online: true, connection: 'connected', room, received: performance.now() })
    if (room?.gameView && old?.revision !== room.revision) {
      const v = room.gameView
      if (v.winners && !old?.gameView?.winners)
        tone(
          !v.winners.length
            ? 'chat'
            : v.winners.some((i) => room.players[i].id === get().me?.id)
              ? 'win'
              : 'loss',
        )
      else if (!v.winners) tone('move')
    }
  })
  void restore()
  return () => {
    document.removeEventListener('click', click)
    document.removeEventListener('visibilitychange', visibility)
    clearInterval(ping)
    socket.removeAllListeners()
    socket.disconnect()
  }
}

export async function restore() {
  try {
    if (localStorage.session) {
      update({ connection: 'restoring' })
      login(await api<User>('users/me'))
    }
  } catch (e) {
    if (localStorage.session) update({ connection: 'lost' })
    failure(e)
  } finally {
    update({ ready: true })
  }
}
