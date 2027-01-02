import { AvatarPicker, Setup } from './setup'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Link,
  Navigate,
  Routes,
  Route,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { motion, MotionConfig } from 'framer-motion'
import {
  ArrowRight,
  Gamepad2,
  UsersRound,
  Settings,
  HelpCircle,
  Play,
  Pencil,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  DoorOpen,
  Trophy,
} from 'lucide-react'
import { games, ids, gameId, type User } from '@ff/shared'
import { initialize, useStore, send, api, login, failure, restore } from './state'
import { Avatar, Sound, Art, Card, count, Back, Loading, Modal } from './common'
import { Profile, Leaderboard } from './stats'
import { Room } from './room'
import '@fontsource-variable/inter/index.css'
import './style.css'
import './jungle.css'
import './camp.css'
function Header() {
  const { me, room, online } = useStore()
  const [panel, set] = useState('')
  const loc = useLocation()
  const home = loc.pathname === '/'
  const [still, freeze] = useState(localStorage.still === 'true')
  useEffect(() => {
    document.body.classList.toggle('still', still)
    localStorage.still = String(still)
  }, [still])
  useEffect(() => {
    set(loc.hash === '#how' ? 'How to play' : '')
    window.scrollTo(0, 0)
  }, [loc])
  if (loc.pathname === '/room' && room) return null
  const close = () => set('')
  return (
    <header className={'hud ' + (home ? 'homeHud' : '')}>
      {!home && (
        <Link to="/" className="brand" aria-label="Friendly Fire home">
          <img src="/jungle/crest.webp" alt="" />
          <span>
            Friendly <em>Fire</em>
          </span>
        </Link>
      )}
      {home && (
        <Link
          className="playerTag"
          to="/profile"
          aria-label={me ? 'My profile' : 'Choose your player'}
        >
          {me ? (
            <Avatar i={me.avatar} size={42} />
          ) : (
            <img src="/jungle/crest.webp" alt="" width="42" />
          )}
          <span>{me?.name ?? 'Guest'}</span>
          {me ? (
            <i className={online ? 'online' : ''} title={online ? 'Online' : 'Offline'} />
          ) : (
            <Pencil size={16} />
          )}
        </Link>
      )}
      <div className="hudButtons">
        {!home && me && (
          <Link className="icon" aria-label="My profile" to="/profile">
            <Avatar i={me.avatar} size={36} />
          </Link>
        )}
        <Sound />
        <button className="icon" aria-label="How to play" onClick={() => set('How to play')}>
          <HelpCircle />
        </button>
        <button className="icon" aria-label="Settings" onClick={() => set('Settings')}>
          <Settings />
        </button>
      </div>
      {panel && (
        <Modal close={close} title={panel}>
          <div className="stack">
            {panel === 'How to play' ? (
              <ol className="guide stack">
                <li>
                  <b>Pick an animal</b>Choose a nickname and a companion.
                </li>
                <li>
                  <b>Meet your friends</b>Pick a game and create a room. Share the code, or enter a
                  friend's code with Join Room.
                </li>
                <li>
                  <b>Ready up</b>Everyone taps Ready Up. The host starts the match when all players
                  are ready.
                </li>
              </ol>
            ) : (
              <label className="row">
                Reduce motion
                <input type="checkbox" checked={still} onChange={(e) => freeze(e.target.checked)} />
              </label>
            )}
            <Link className="btn" to={room ? '/room' : '/lobby'} onClick={close}>
              {room ? 'Return to room' : 'Play Games'}
            </Link>
            <div className="row">
              <Link className="text" to="/profile" onClick={close}>
                My profile
              </Link>
              <Link className="text" to="/leaderboard" onClick={close}>
                Leaderboard
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </header>
  )
}
function Duel() {
  const [clash, setClash] = useState(false)
  useEffect(() => {
    if (!clash) return
    const rest = window.setTimeout(() => setClash(false), 560)
    return () => window.clearTimeout(rest)
  }, [clash])
  return (
    <button
      type="button"
      className={'duel' + (clash ? ' clash' : '')}
      aria-label="Make Moss and Fox clash swords"
      onClick={() => setClash(true)}
    >
      <span className="fighter moss" />
      <span className="duelMark" aria-hidden="true">
        VS
      </span>
      <span className="fighter fox" />
    </button>
  )
}
function Home() {
  const room = useStore((s) => s.room)
  return (
    <section className="sunrise" aria-labelledby="homeTitle">
      <h1 id="homeTitle" className="wordmark" aria-label="Friendly Fire">
        <span aria-hidden="true">
          {Array.from('Friendly', (letter) => (
            <span key={letter}>{letter}</span>
          ))}
        </span>
        <em aria-hidden="true">Fire</em>
      </h1>
      <Duel />
      <div className="homeActions">
        <div className="center">
          <Link className="btn playBtn" aria-label="Play Games" to="/lobby">
            <Play fill="currentColor" />
            Play Games
          </Link>
          <Link className="btn secondary" to={room ? '/room' : '/join'}>
            <DoorOpen />
            {room ? 'My Room' : 'Join Room'}
          </Link>
        </div>
        <Link className="rankLink" aria-label="Leaderboard" to="/leaderboard">
          <Trophy fill="#ffbe2e" color="#ffe592" />
          Leaderboard
        </Link>
      </div>
    </section>
  )
}
function Entry() {
  const [name, setName] = useState(''),
    [avatar, set] = useState(0),
    [busy, wait] = useState(false)
  const path = useLocation().pathname
  return (
    <div className="wrap narrow">
      <Back to="/">Home</Back>
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault()
          wait(true)
          try {
            const r = await api<{ user: User; token: string }>('guests', { name, avatar })
            login(r.user, r.token)
          } catch (e) {
            failure(e)
          } finally {
            wait(false)
          }
        }}
      >
        <div className="tag">
          <Gamepad2 size={18} /> PLAYER SETUP
        </div>
        <h2>{path.startsWith('/join') ? 'Join your friends' : 'Choose your player'}</h2>
        <label>
          Username
          <input
            autoFocus
            placeholder="Enter a display name"
            required
            minLength={2}
            maxLength={18}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div>
          <AvatarPicker value={avatar} choose={set} />
        </div>
        <button className="btn" disabled={busy}>
          {busy ? 'Connecting…' : 'Continue'}
          <ArrowRight size={18} />
        </button>
        <small>Guest progress is linked to this browser session.</small>
      </form>
    </div>
  )
}
function Lobby() {
  const currentRoom = useStore((s) => s.room)
  const [q, search] = useState(''),
    [category, filter] = useState('All games')
  const [page, turn] = useState(0)
  const shown = ids.filter(
    (id) =>
      (category === 'All games' || games[id].category === category) &&
      games[id].name.toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <div className="wrap page lodge">
      <h1>Choose a Game</h1>
      <div className="lodgeTools">
        <label className="search">
          <Search size={19} />
          <input
            aria-label="Search games"
            type="search"
            placeholder="Search games"
            value={q}
            onChange={(e) => {
              search(e.target.value)
              turn(0)
            }}
          />
        </label>
        <span className="select">
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              filter(e.target.value)
              turn(0)
            }}
          >
            {['All games', ...new Set(ids.map((id) => games[id].category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <ChevronDown size={18} />
        </span>
        <Link className="btn compact" to={currentRoom ? '/room' : '/join'}>
          <DoorOpen size={18} />
          {currentRoom ? 'My Room' : 'Join Room'}
        </Link>
      </div>
      {currentRoom && (
        <p className="mb-5">Leave your current room before selecting another game.</p>
      )}
      <div className="cards" inert={!!currentRoom}>
        {shown.slice(page * 6, page * 6 + 6).map((id) => (
          <Card key={id} id={id} />
        ))}
      </div>
      {!shown.length && <p className="panel">No games match this search.</p>}
      <div className="shelfNav">
        <Link className="btn compact secondary" to="/">
          <ChevronLeft />
          Back
        </Link>
        {shown.length > 6 && (
          <div className="pages center">
            <button
              className="icon"
              disabled={page === 0}
              aria-label="Previous games"
              onClick={() => turn(page - 1)}
            >
              <ChevronLeft />
            </button>
            {Array.from({ length: Math.ceil(shown.length / 6) }, (_, n) => (
              <button
                key={n}
                aria-label={'Page ' + (n + 1)}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => turn(n)}
              >
                <i />
              </button>
            ))}
            <button
              className="icon"
              disabled={(page + 1) * 6 >= shown.length}
              aria-label="Next games"
              onClick={() => turn(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
        <span>{shown.length} games</span>
      </div>
    </div>
  )
}
function Join() {
  const { code = '', id } = useParams(),
    [value, set] = useState(code),
    online = useStore((s) => s.online)
  const nav = useNavigate()
  return (
    <div className="wrap narrow">
      <Back />
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await send('join-room', { code: value, game: id })) nav('/room', { replace: true })
        }}
      >
        <h2>Join Room</h2>
        <p>Enter the six-character code from your host.</p>
        <input
          className="code"
          aria-label="Room code"
          placeholder="ABC123"
          autoFocus
          required
          minLength={6}
          maxLength={6}
          value={value}
          autoComplete="off"
          autoCapitalize="characters"
          onPaste={(e) => {
            const pasted = e.clipboardData
              .getData('text')
              .trim()
              .split('/')
              .pop()!
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
            if (pasted.length === 6) {
              e.preventDefault()
              set(pasted)
            }
          }}
          onChange={(e) => set(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        />
        <button className="btn" disabled={!online || value.length !== 6}>
          <DoorOpen />
          {online ? 'Join Room' : 'Connecting…'}
        </button>
      </form>
    </div>
  )
}
function Detail({ create = false }: { create?: boolean }) {
  const p = gameId.safeParse(useParams().id)
  if (!p.success) return <Navigate to="/lobby" />
  const id = p.data,
    g = games[id]
  return (
    <div className="wrap page">
      <Back />
      <div className="panel split">
        <Art n={g.image} />
        <div className="stack">
          <small>
            <UsersRound size={16} />
            {count(id)} · {g.category}
          </small>
          <h1>{g.name}</h1>
          <p>{g.summary}</p>
          {create ? (
            <Setup id={id} />
          ) : (
            <>
              <h3>How to play</h3>
              <p>{g.rules}</p>
              <div className="actions">
                <Link className="btn" to={'/create/' + id}>
                  <Plus />
                  Create Room
                </Link>
                <Link className="btn secondary" to={'/game/' + id + '/join'}>
                  Join Room
                  <ChevronRight />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
function App() {
  const { me, ready, room, online, connection } = useStore(),
    loc = useLocation()
  const home = loc.pathname === '/'
  const inRoom = loc.pathname === '/room' && !!room
  const scene = home
    ? 'home'
    : inRoom
      ? !room.gameView
        ? 'camp'
        : room.status === 'FINISHED'
          ? 'victory'
          : 'match'
      : loc.pathname === '/lobby' && me
        ? 'shelves'
        : loc.pathname === '/profile' || loc.pathname === '/leaderboard'
          ? 'journal'
          : 'gate'
  const content =
    !ready || (!me && connection === 'lost') ? (
      <div className="wrap page">
        <Loading />
      </div>
    ) : !me ? (
      <Entry />
    ) : room && !['/room', '/profile', '/lobby'].includes(loc.pathname) ? (
      <Navigate to="/room" replace />
    ) : (
      <Routes>
        <Route path="/lobby" element={<Lobby />} />
        <Route path="/join/:code?" element={<Join />} />
        <Route path="/game/:id/join" element={<Join />} />
        <Route path="/game/:id" element={<Detail />} />
        <Route path="/create/:id" element={<Detail create />} />
        <Route path="/profile" element={<Profile />} />
        <Route
          path="/room"
          element={
            room ? (
              <Room room={room} me={me} />
            ) : online ? (
              <Navigate replace to="/lobby" />
            ) : (
              <Loading />
            )
          }
        />
        <Route path="*" element={<Navigate to="/lobby" />} />
      </Routes>
    )
  return (
    <MotionConfig reducedMotion="user">
      <div className={'world ' + scene}>
        <Header />
        {!home && connection === 'restoring' && (
          <div className="banner" role="status">
            Restoring your session…
          </div>
        )}
        {me && connection === 'connecting' && (
          <div className="banner" role="status">
            Connecting to the arena…
          </div>
        )}
        {connection === 'lost' && (
          <div className="offline">
            Disconnected · <button onClick={() => (me ? login(me) : restore())}>Reconnect</button>
          </div>
        )}
        {room && !home && loc.pathname !== '/room' && (
          <Link className="banner" to="/room">
            Return to room {room.code} <ArrowRight size={15} />
          </Link>
        )}
        <motion.main
          key={loc.pathname}
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="*" element={content} />
          </Routes>
        </motion.main>
        <Toaster
          position="top-center"
          toastOptions={{ style: { pointerEvents: 'none', background: '#103D31', color: 'white' } }}
        />
      </div>
    </MotionConfig>
  )
}
const dispose = initialize()
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
if (import.meta.hot) import.meta.hot.dispose(dispose)
