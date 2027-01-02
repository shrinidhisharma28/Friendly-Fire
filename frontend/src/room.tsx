import { useEffect, useState, useRef, lazy, Suspense, type ComponentType } from 'react'
import { motion } from 'framer-motion'
import {
  LogOut,
  Send,
  Crown,
  BookOpen,
  Timer,
  Wifi,
  Trophy,
  RotateCcw,
  MessageCircle,
  UsersRound,
} from 'lucide-react'
import { Camp } from './camp'
import { useNavigate } from 'react-router-dom'
import { type RoomView, type User, type Id, colors, games, symbols } from '@ff/shared'
import { Avatar, Loading, Modal, Sound } from './common'
import { useStore, send, tone } from './state'
import { Setup } from './setup'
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
  if (r.game === 'quiz' && sec !== null)
    return (
      <div className="quizClock">
        <span>{sec}s</span>
        <progress
          aria-label="Time remaining"
          value={sec}
          max={
            v.phase === 'Reveal' ? (r.settings.category === 'Quick Mix' ? 2 : 5) : +r.settings.timer
          }
        />
      </div>
    )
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
        {r.players.map((p, j) =>
          !w.length || w.includes(j) ? <Avatar key={p.id} i={p.avatar} size={60} /> : null,
        )}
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
              <Avatar i={r.players[j].avatar} size={34} /> {rank + 1}. {name}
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
    g = games[r.game],
    v = r.gameView,
    Board = boards[r.game]
  const leave = async () => {
    if (await send('leave-room')) nav('/lobby', { replace: true })
  }
  const close = () => set('')
  useEffect(() => {
    set('')
    window.scrollTo(0, 0)
  }, [r.matchId, r.status === 'FINISHED'])
  if (i < 0) return <Loading />
  const finished = r.status === 'FINISHED'
  return (
    <>
      {!v ? (
        <Camp r={r} i={i} open={set} chatOpen={modal === 'chat'} />
      ) : (
        <div className={'wrap page room ' + (r.game === 'quiz' ? 'quizRoom' : '')}>
          <div className="row flex-wrap gap-3">
            <div>
              <small className="live">
                <Wifi size={15} />
                {online ? 'Connected · ' + latency + ' ms' : 'Offline'} · {r.code}
              </small>
              <h1>{g.name}</h1>
            </div>
            <div className="actions">
              <Sound />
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
              {finished && <Result r={r} i={i} leave={leave} />}
              <section className="panel stack boardPanel">
                {r.game === 'quiz' && !finished && (
                  <div className="quizTeam">
                    {r.players
                      .filter((_, k) => r.players.length <= 4 || k === i)
                      .map((p) => (
                        <div key={p.id}>
                          <Avatar i={p.avatar} size={68} />
                          <span>{p.name}</span>
                        </div>
                      ))}
                    {r.players.length > 4 && <a href="#score">+{r.players.length - 1} players</a>}
                  </div>
                )}
                <div className="row gameStatus">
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
                    {r.settings.rounds && (
                      <small>
                        Round {v.round} / {r.settings.rounds}
                      </small>
                    )}
                    <Clock r={r} />
                  </div>
                </div>
                <fieldset disabled={finished || r.paused || !online || v.phase === 'Reveal'}>
                  <Suspense fallback={<Loading />}>
                    <Board key={r.matchId + '-' + v.round} r={r} v={v} i={i} b={v.board} />
                  </Suspense>
                </fieldset>
              </section>
            </div>
            <aside className="stack" id="score">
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
        </div>
      )}
      {modal && (
        <Modal
          title={
            modal === 'chat'
              ? 'Camp chat'
              : modal === 'edit'
                ? 'Room settings'
                : modal === 'rules'
                  ? 'How to play'
                  : modal === 'leave'
                    ? 'Leave room?'
                    : 'Copy invitation'
          }
          close={close}
        >
          {modal === 'chat' ? (
            <Chat room={r} />
          ) : modal === 'edit' && r.host === me.id ? (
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
            <p>Only the host can edit settings.</p>
          )}
        </Modal>
      )}
    </>
  )
}
