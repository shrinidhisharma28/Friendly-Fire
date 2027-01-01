import { AvatarPicker, Setup } from './setup'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Link,
  NavLink,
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
  Flame,
  LogIn,
  Menu,
  X,
  ChevronRight,
  Search,
  Plus,
  DoorOpen,
  ShieldCheck,
  Radio,
  Trophy,
} from 'lucide-react'
import { games, ids, gameId, type User, type Id } from '@ff/shared'
import { initialize, useStore, send, api, login, failure } from './state'
import { Avatar, Sound, Art, Card, count, Back, Loading } from './common'
import { Profile, Leaderboard } from './stats'
import { Room } from './room'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/space-grotesk/index.css'
import './style.css'
const featured: Id[] = ['ttt', 'chess', 'quiz', 'fleet']
function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/mark.svg" alt="" />
      <span>
        Friendly <em>Fire</em>
      </span>
    </Link>
  )
}
function Header() {
  const { me, room } = useStore(),
    [open, set] = useState(false),
    loc = useLocation()
  useEffect(() => {
    set(false)
    if (loc.hash)
      requestAnimationFrame(() =>
        document
          .querySelector('footer')
          ?.previousElementSibling?.scrollIntoView({ behavior: 'smooth' }),
      )
    else window.scrollTo(0, 0)
  }, [loc])
  return (
    <header>
      <div className="wrap row">
        <Brand />
        <nav className={open ? 'open' : ''}>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/lobby">Games</NavLink>
          <NavLink to="/leaderboard">Leaderboard</NavLink>
          <Link to="/#how" onClick={() => set(false)}>
            How to Play
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <Sound />
          {me && (
            <Link aria-label="My profile" to="/profile">
              <Avatar i={me.avatar} />
            </Link>
          )}
          <Link className="btn compact" to={room ? '/room' : '/join'}>
            <LogIn size={17} />
            {room ? 'My Room' : 'Join Room'}
          </Link>
          <button className="icon mobile" aria-label="Menu" onClick={() => set(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
function Home() {
  return (
    <>
      <section className="hero">
        <div className="heroArt" />
        <div className="wrap">
          <div className="tag">
            <span />
            REAL-TIME MULTIPLAYER
          </div>
          <h1>
            Play Together.
            <br />
            <em>Compete Forever.</em>
          </h1>
          <p>
            Challenge your friends across 15 games in private rooms. No sign-up, just a room code.
          </p>
          <div className="actions">
            <Link className="btn" to="/lobby">
              <Gamepad2 /> Play Now <ArrowRight size={18} />
            </Link>
            <Link className="btn secondary" to="/join">
              <LogIn size={19} /> Join Room
            </Link>
          </div>
        </div>
      </section>
      <section className="wrap featured">
        <div className="row">
          <h2>
            <Flame className="accent" fill="currentColor" />
            Featured Games
          </h2>
          <Link to="/lobby" className="more">
            View all games <ArrowRight size={17} />
          </Link>
        </div>
        <div className="cards">
          {featured.map((id) => (
            <Card key={id} id={id} featured />
          ))}
        </div>
      </section>
      <section className="wrap how" id="how">
        <h2>How to Play</h2>
        <div className="steps">
          {[
            [Gamepad2, 'Choose a game', 'Pick a nickname and avatar, then choose from 15 games.'],
            [
              ShieldCheck,
              'Create a private room',
              'Choose your settings and send the six-character code or invite link to friends.',
            ],
            [
              Radio,
              'Ready up together',
              'Join with the code, mark yourself ready and let the host start the live match.',
            ],
          ].map(([Icon, title, desc], i) => (
            <div key={i}>
              <Icon />
              <h3>{String(title)}</h3>
              <p>{String(desc)}</p>
            </div>
          ))}
        </div>
      </section>
      <footer>
        <div className="wrap row">
          <Brand />
          <Link to="/leaderboard">
            <Trophy size={16} />
            Leaderboard
          </Link>
        </div>
      </footer>
    </>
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
          Choose an avatar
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
  const shown = ids.filter(
    (id) =>
      (category === 'All games' || games[id].category === category) &&
      games[id].name.toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <div className="wrap page">
      <div className="row flex-wrap gap-4">
        <h1>Game Lobby</h1>
        <label className="search">
          <Search size={19} />
          <input
            aria-label="Search games"
            type="search"
            placeholder="Search games"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className="filters">
        {['All games', ...new Set(ids.map((id) => games[id].category))].map((c) => (
          <button key={c} className={category === c ? 'selected' : ''} onClick={() => filter(c)}>
            {c}
          </button>
        ))}
      </div>
      {currentRoom && (
        <p className="mb-5">Leave your current room before selecting another game.</p>
      )}
      <div className="cards" inert={!!currentRoom}>
        {shown.map((id) => (
          <Card key={id} id={id} />
        ))}
      </div>
      {!shown.length && <p>No games match this search.</p>}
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
  const { me, ready, room, online } = useStore(),
    loc = useLocation()
  const content = !ready ? (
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
      <Header />
      {me && !online && (
        <div className="offline">
          Disconnected · <button onClick={() => login(me)}>Reconnect</button>
        </div>
      )}
      {room && loc.pathname !== '/room' && (
        <Link className="banner" to="/room">
          Return to room {room.code} <ArrowRight size={15} />
        </Link>
      )}
      <motion.main
        key={loc.pathname}
        initial={{ opacity: 0.5 }}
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
        position="bottom-center"
        toastOptions={{ style: { background: '#223047', color: 'white' } }}
      />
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
