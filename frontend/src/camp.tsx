import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Crown,
  Link2,
  MessageCircle,
  Play,
  Plus,
  Settings2,
  Share2,
  WifiOff,
} from 'lucide-react'
import { games, type RoomView } from '@ff/shared'
import { Avatar, Sound, Modal } from './common'
import { option } from './setup'
import { send, useStore } from './state'
import toast from 'react-hot-toast'

type Props = { r: RoomView; i: number; open: (name: string) => void; chatOpen: boolean }
export function Camp({ r, i, open, chatOpen }: Props) {
  const online = useStore((s) => s.online)
  const mine = r.players[i],
    host = r.host === mine.id
  const [busy, wait] = useState(false)
  const [share, show] = useState('')
  const [seen, read] = useState(() => r.chat.at(-1)?.time ?? 0)
  const config = JSON.stringify([r.capacity, r.settings])
  const last = useRef(config)
  useEffect(() => {
    if (last.current !== config) {
      const [capacity, settings] = JSON.parse(last.current)
      const changes = Object.entries(r.settings)
        .filter(([k, v]) => settings[k] !== v)
        .map(([k, v]) => k + ' · ' + option(k, v, r.game))
      if (capacity !== r.capacity) changes.push(r.capacity + ' seats')
      toast('Ready up again. Updated ' + changes.join(' / '), { id: 'config', duration: 3000 })
      last.current = config
    }
  }, [config, r.capacity, r.settings, r.game])
  useEffect(() => {
    if (chatOpen) read(r.chat.at(-1)?.time ?? 0)
  }, [chatOpen, r.chat])
  const unread = r.chat.filter((m) => m.name && m.name !== mine.name && m.time > seen).length
  const invite = location.origin + '/join/' + r.code
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(value === r.code ? 'Code copied' : 'Invite link copied')
      show('')
    } catch {
      show(value)
    }
  }
  async function handle(start = false) {
    if (busy || !online) return
    wait(true)
    try {
      if (start) await send('start-game')
      else await send('player-ready', { ready: !mine.ready })
    } finally {
      wait(false)
    }
  }
  const joined = r.players.length,
    empty = r.capacity - joined,
    ready = r.players.filter((p) => p.online && p.ready).length
  const pending = r.players.filter((p) => !p.online || !p.ready)
  const full = empty === 0,
    canStart = r.status === 'READY'
  const status = !online
    ? 'Connection lost'
    : joined < games[r.game].min
      ? 'Waiting for one more player'
      : canStart
        ? host
          ? 'Ready when you are'
          : 'Waiting for the host'
        : pending.length === 1
          ? 'Waiting for ' + pending[0].name
          : ready + ' of ' + joined + ' ready'
  const summary =
    r.game === 'quiz'
      ? [r.settings.category, r.settings.rounds + ' rounds', r.settings.timer + 's']
      : Object.entries(r.settings).map(([k, v]) => k + ' ' + option(k, v, r.game))
  const slots = joined + Number(!full)
  return (
    <section
      className={'campScene ' + (slots > 4 ? 'crowd ' : '') + (canStart ? 'lit' : '')}
      aria-label="Waiting room"
    >
      <div className="rays" aria-hidden="true" />
      <div className="campHud">
        <Link to="/profile" className="playerTag" aria-label="My profile">
          <Avatar i={mine.avatar} size={42} />
          <span>{mine.name}</span>
          <i className={online ? 'online' : ''} title={online ? 'Connected' : 'Disconnected'} />
        </Link>
        <div className="hudButtons">
          <Sound />
          <button className="icon" aria-label="Rules" onClick={() => open('rules')}>
            <BookOpen />
          </button>
          {host && (
            <button className="icon" aria-label="Room settings" onClick={() => open('edit')}>
              <Settings2 />
            </button>
          )}
        </div>
      </div>
      <div className="campTitle">
        <h1>{r.game === 'quiz' ? 'Quiz Camp' : games[r.game].name}</h1>
        <div className="modeLine">{summary.join('  •  ') || 'Head to head'}</div>
        <div className="woodSign">
          <span>Room code</span>
          <button className="code" aria-label="Copy room code" onClick={() => copy(r.code)}>
            {r.code}
            <Copy />
          </button>
        </div>
        <div className="headcount">
          {joined} / {r.capacity} players{full ? ' · Room full' : ''}
        </div>
      </div>
      <div className="rosterArea" aria-label="Players">
        <div
          className="firelight"
          aria-hidden="true"
          style={{ opacity: 0.22 + (ready / joined) * 0.78 }}
        />
        <div className={'roster slots' + slots}>
          {r.players.map((p, index) => (
            <div
              className={'seat ' + (p.online ? (p.ready ? 'prepared' : '') : 'absent')}
              key={p.id}
            >
              <div className="figure">
                {p.id === r.host && (
                  <Crown className="hostCrown" aria-label="Host" fill="currentColor" />
                )}
                <div
                  className="actor"
                  style={{ transform: index >= Math.ceil(slots / 2) ? 'scaleX(-1)' : undefined }}
                >
                  <Avatar i={p.avatar} size="100%" />
                </div>
              </div>
              <div className="plate" title={p.name}>
                <b>
                  <span>{p.name}</span>
                  {p.id === mine.id && <em>You</em>}
                </b>
                <small>
                  {!p.online ? (
                    <>
                      <WifiOff size={14} />
                      Reconnecting
                    </>
                  ) : p.ready ? (
                    <>
                      <Check size={16} />
                      Ready
                    </>
                  ) : (
                    'Waiting'
                  )}
                </small>
              </div>
            </div>
          ))}
          {!full && (
            <button
              className="seat inviteSeat"
              onClick={() => show(invite)}
              aria-label="Invite friends"
            >
              <span className="stump">
                <Plus />
              </span>
              <span className="plate">
                <b>+ Invite</b>
                <small>
                  {empty} open {empty === 1 ? 'seat' : 'seats'}
                </small>
              </span>
            </button>
          )}
        </div>
      </div>
      <div className="campBottom">
        <div role="status">{status}</div>
        <div className="campActions">
          <button className="btn secondary compact" onClick={() => open('leave')}>
            <ArrowLeft />
            Leave
          </button>
          <div className="center">
            {host && (
              <button
                className="btn start"
                disabled={!online || busy || !mine.ready || !canStart}
                onClick={() => handle(true)}
              >
                <Play fill="currentColor" />
                Start Match
              </button>
            )}
            <button
              className={'btn ' + (mine.ready ? 'secondary' : '')}
              disabled={!online || busy}
              onClick={() => handle()}
            >
              <Check />
              {mine.ready ? 'Unready' : 'Ready Up'}
            </button>
          </div>
          <button className="btn secondary compact" onClick={() => open('chat')}>
            <MessageCircle />
            Chat{unread > 0 && <b>{unread}</b>}
          </button>
        </div>
      </div>
      {share && (
        <Modal title={share === r.code ? 'Room code' : 'Invite friends'} close={() => show('')}>
          <div className="stack">
            <input
              readOnly
              aria-label="Invitation"
              onFocus={(e) => e.target.select()}
              value={share}
            />
            <button className="btn" onClick={() => copy(share)}>
              <Link2 />
              {share === r.code ? 'Copy code' : 'Copy invite link'}
            </button>
            {typeof navigator.share === 'function' && share === invite && (
              <button
                className="btn secondary"
                onClick={async () => {
                  try {
                    await navigator.share({ title: 'Friendly Fire', url: invite })
                  } catch (e) {
                    if (!(e instanceof Error && e.name === 'AbortError'))
                      toast.error('Select the link above to share it.')
                  }
                }}
              >
                <Share2 />
                Share
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  )
}
