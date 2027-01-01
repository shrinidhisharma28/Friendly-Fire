import { useEffect, useState, useRef, lazy, Suspense, type ComponentType } from 'react'
import { motion } from 'framer-motion'
import {
  Copy,
  Link2,
  LogOut,
  Send,
  Crown,
  Check,
  Settings2,
  BookOpen,
  Timer,
  Wifi,
  Trophy,
  RotateCcw,
  Play,
  MessageCircle,
  UsersRound,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { type RoomView, type User, type Id, colors, games, symbols } from '@ff/shared'
import { Avatar, Loading, Modal } from './common'
import { useStore, send, tone } from './state'
import { Setup, option } from './setup'
import type { Props } from './games/types'
const modules = import.meta.glob('./games/*.tsx')
const boards = Object.fromEntries(
  Object.entries(modules).map(([path, load]) => [
    path.split('/').pop()!.split('.')[0],
    lazy(load as () => Promise<{ default: ComponentType<Props> }>),
  ]),
) as unknown as Record<Id, ComponentType<Props>>
function Chat({ room: r }: { room: RoomView }) {
  const [text, set] = useState(''),
    ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight
  }, [r.chat])
  return (
    <section className="panel chat">
      <h3>
        <MessageCircle size={19} />
        Room chat
      </h3>
      <div ref={ref} aria-live="polite">
        {r.chat.map((m, i) =>
          m.name ? (
            <div key={i} className="bubble">
              <Avatar i={m.avatar!} size={26} />
              <div>
                <b>{m.name}</b>{' '}
                <time>
                  {new Date(m.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </time>
                <div>{m.text}</div>
              </div>
            </div>
          ) : (
            <small key={i}>{m.text}</small>
          ),
        )}
      </div>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (text.trim() && (await send('send-message', { text }))) set('')
        }}
      >
        <input
          maxLength={240}
          aria-label="Chat message"
          placeholder="Type a message…"
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <button className="btn compact" aria-label="Send message" disabled={!text.trim()}>
          <Send size={17} />
        </button>
      </form>
    </section>
  )
}
function Clock({ r }: { r: RoomView }) {
  const t = useStore((s) => s.received),
    v = r.gameView!,
    [now, set] = useState(performance.now())
  const sec =
    v.remaining === null
      ? null
      : Math.max(0, Math.ceil((v.remaining - (r.paused ? 0 : Math.max(0, now - t))) / 1000))
  useEffect(() => {
    const timer = setInterval(() => set(performance.now()), 150)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (sec !== null && sec <= 3 && sec > 0 && !r.paused) tone('warning')
  }, [sec, r.paused])
  return sec === null ? null : (
    <b className="clock">
      <Timer size={17} />
      {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}
    </b>
  )
}
function Result({ r, i, leave }: { r: RoomView; i: number; leave: () => void }) {
  const v = r.gameView!,
    w = v.winners!,
    me = r.players[i],
    voted = r.votes.includes(me.id)
  const eligible = r.players.every((p) => p.online && !p.departed)
  const standings = r.players
    .map((p, j) => ({ ...p, j }))
    .sort((a, b) => +w.includes(b.j) - +w.includes(a.j) || v.points[b.j] - v.points[a.j])
  return (
    <section className="panel stack result">
      <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="center">
        <Trophy size={38} color="#fbbf24" />
      </motion.div>
      <h2>
        {w.length
          ? w.map((k) => r.players[k].name).join(' & ') + (w.length > 1 ? ' win!' : ' wins!')
          : 'Draw'}
      </h2>
      <p>
        {v.reason} · {Math.round(v.elapsed / 1000)}s
      </p>
      {standings.map(({ id, j, name }, rank) => (
        <div key={id}>
          <div className="row item">
            <b style={{ color: colors[j] }}>
              {rank + 1}. {name}
            </b>
            <small>{v.metrics[j]}</small>
            <b>{v.points[j]} pts</b>
          </div>
          {r.game === 'color' && (
            <div
              style={{ background: colors[j], height: 8, borderRadius: 8, width: v.metrics[j] }}
            />
          )}
        </div>
      ))}
      <div className="actions">
        {eligible && (
          <button
            className="btn"
            disabled={voted}
            onClick={() =>
              send(
                r.votes.length ? 'respond-rematch' : 'request-rematch',
                r.votes.length ? { accept: true } : {},
              )
            }
          >
            <RotateCcw size={17} />
            {voted
              ? 'Waiting ' + r.votes.length + '/' + r.players.length
              : r.votes.length
                ? 'Accept Rematch'
                : 'Play Again'}
          </button>
        )}
        {!!r.votes.length && !voted && (
          <button
            className="btn secondary"
            onClick={() => send('respond-rematch', { accept: false })}
          >
            Decline
          </button>
        )}
        <button className="btn secondary" onClick={() => send('return-to-waiting')}>
          Waiting Room
        </button>
        <button className="text" onClick={leave}>
          Return to Lobby
        </button>
      </div>
    </section>
  )
}
export function Room({ room: r, me }: { room: RoomView; me: User }) {
  const [modal, set] = useState(''),
    nav = useNavigate(),
    { latency, online } = useStore()
  const i = r.players.findIndex((p) => p.id === me.id),
    host = r.host === me.id,
    g = games[r.game],
    v = r.gameView,
    Board = boards[r.game]
  const leave = async () => {
    if (await send('leave-room')) nav('/lobby', { replace: true })
  }
  async function copy(t: string) {
    try {
      await navigator.clipboard.writeText(t)
      toast.success('Copied')
    } catch {
      set(t)
    }
  }
  const close = () => set('')
  useEffect(() => {
    set('')
    window.scrollTo(0, 0)
  }, [r.matchId, r.status === 'FINISHED'])
  if (i < 0) return <Loading />
  const mine = r.players[i],
    finished = r.status === 'FINISHED'
  return (
    <div className="wrap page room">
      <div className="row flex-wrap gap-3">
        <div>
          <small className="live">
            <Wifi size={15} />
            {online ? 'Connected · ' + latency + ' ms' : 'Offline'} · {r.code}
          </small>
          <h1>{g.name}</h1>
        </div>
        <div className="actions">
          <button className="btn compact secondary" onClick={() => set('rules')}>
            <BookOpen size={16} />
            Rules
          </button>
          <button className="btn compact secondary" onClick={() => set('leave')}>
            <LogOut size={16} />
            Leave Room
          </button>
        </div>
      </div>
      <div className="columns">
        <div className="stack">
          {!v ? (
            <section className="panel stack">
              <div className="row">
                <h2>Waiting Room</h2>
                {host && (
                  <button className="icon" aria-label="Room settings" onClick={() => set('edit')}>
                    <Settings2 />
                  </button>
                )}
              </div>
              <div className="invite">
                <small>ROOM CODE</small>
                <button className="code" aria-label="Copy room code" onClick={() => copy(r.code)}>
                  {r.code}
                  <Copy size={22} />
                </button>
                <button className="text" onClick={() => copy(location.origin + '/join/' + r.code)}>
                  <Link2 size={17} /> Copy invite link
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(r.settings).map(([k, v]) => (
                  <span key={k} className="badge">
                    {k} · {option(k, v, r.game)}
                  </span>
                ))}
              </div>
              <p>{g.rules}</p>
              <div className="actions">
                <button
                  className={'btn ' + (mine.ready ? 'secondary' : '')}
                  onClick={() => send('player-ready', { ready: !mine.ready })}
                >
                  <Check />
                  {mine.ready ? 'Unready' : 'Ready Up'}
                </button>
                {host && (
                  <button
                    className="btn"
                    onClick={() => send('start-game')}
                    disabled={r.status !== 'READY'}
                  >
                    <Play size={16} /> Start Game
                  </button>
                )}
              </div>
              <small>
                {r.status === 'READY'
                  ? host
                    ? 'Everyone is ready.'
                    : 'Waiting for the host to start.'
                  : 'At least two players must join and everyone must be ready.'}
              </small>
            </section>
          ) : (
            <>
              {finished && <Result r={r} i={i} leave={leave} />}
              <section className="panel stack boardPanel">
                <div className="row">
                  <strong>
                    {finished
                      ? 'Final board'
                      : r.paused
                        ? 'Paused · reconnecting'
                        : v.phase === 'Reveal'
                          ? v.reason || 'Round results'
                          : v.turn < 0
                            ? v.phase
                            : v.turn === i
                              ? 'Your turn'
                              : r.players[v.turn].name + '’s turn'}
                  </strong>
                  <div className="flex items-center gap-3">
                    {r.settings.rounds && <small>Round {v.round}</small>}
                    <Clock r={r} />
                  </div>
                </div>
                <fieldset disabled={finished || r.paused || !online || v.phase === 'Reveal'}>
                  <Suspense fallback={<Loading />}>
                    <Board key={r.matchId + '-' + v.round} r={r} v={v} i={i} b={v.board} />
                  </Suspense>
                </fieldset>
              </section>
            </>
          )}
        </div>
        <aside className="stack">
          <section className="panel stack">
            <div className="row">
              <h3>
                <UsersRound size={19} />
                {v ? 'Scoreboard' : 'Players'}
              </h3>
              <small>
                {r.players.filter((p) => !p.departed).length} / {r.capacity}
              </small>
            </div>
            {r.players.map((p, j) => (
              <div className="row" key={p.id}>
                <div className="flex gap-2 items-center">
                  <Avatar i={p.avatar} />
                  <div>
                    <b className="name">
                      {p.name}
                      {p.id === me.id ? ' (you)' : ''}
                      {p.id === r.host && <Crown size={14} color="#fbbf24" />}
                    </b>
                    <small style={{ color: colors[j] }}>
                      {symbols[j]}{' '}
                      {p.departed
                        ? 'Left'
                        : !p.online
                          ? 'Reconnecting'
                          : v
                            ? v.metrics[j] || 'Playing'
                            : p.ready
                              ? 'Ready'
                              : 'Waiting'}
                    </small>
                  </div>
                </div>
                <div className="text-right">
                  {v && <b>{v.points[j]} pts</b>}
                  <small>Room · {p.score}</small>
                </div>
              </div>
            ))}
          </section>
          <Chat room={r} />
        </aside>
      </div>
      {modal && (
        <Modal
          title={
            modal === 'edit'
              ? 'Room settings'
              : modal === 'rules'
                ? 'How to play'
                : modal === 'leave'
                  ? 'Leave room?'
                  : 'Copy invitation'
          }
          close={close}
        >
          {modal === 'edit' ? (
            <Setup id={r.game} edit done={close} />
          ) : modal === 'rules' ? (
            <p>{g.rules}</p>
          ) : modal === 'leave' ? (
            <div className="stack">
              <p>{v && !finished ? 'Leaving forfeits this match.' : 'You will leave this room.'}</p>
              <button className="btn" onClick={leave}>
                Confirm Leave
              </button>
            </div>
          ) : (
            <input readOnly onFocus={(e) => e.target.select()} value={modal} />
          )}
        </Modal>
      )}
    </div>
  )
}
