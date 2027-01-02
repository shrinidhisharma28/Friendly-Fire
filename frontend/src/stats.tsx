import { useState } from 'react'
import { Award, Trophy, Settings2 } from 'lucide-react'
import { games, ids, type Id, type Result, type User, type Entry, type Stat } from '@ff/shared'
import { Avatar, Back, Loading, useData } from './common'
import { AvatarPicker } from './setup'
import { useStore, api, failure, login, prefs } from './state'
import toast from 'react-hot-toast'
const rate = (s: Stat) => (s.played ? ((100 * s.wins) / s.played).toFixed(1) + '%' : '—')
function Table({ rows }: { rows: { key: string; name: string; avatar?: number; stats: Stat }[] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {['#', 'Name', 'Played', 'Wins', 'Losses', 'Draws', 'Win %', 'Best'].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, name, avatar, stats: s }, i) => (
            <tr key={key}>
              <td>{i + 1}</td>
              <td>
                <span className="flex items-center gap-2">
                  {avatar !== undefined && <Avatar i={avatar} size={30} />}
                  {name}
                </span>
              </td>
              <td>{s.played}</td>
              <td>{s.wins}</td>
              <td>{s.losses}</td>
              <td>{s.draws}</td>
              <td>{rate(s)}</td>
              <td>{s.high}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>Play a match to see results here.</p>}
    </div>
  )
}
export function Leaderboard() {
  const [id, set] = useState('')
  const { data, error } = useData<Entry[]>('leaderboards' + (id ? '/' + id : ''))
  return (
    <div className="wrap page stack">
      <div className="row gap-4 flex-wrap">
        <h1>
          <Trophy className="accent" /> Leaderboard
        </h1>
        <select
          aria-label="Game leaderboard"
          className="fit"
          value={id}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All games</option>
          {ids.map((k) => (
            <option value={k} key={k}>
              {games[k].name}
            </option>
          ))}
        </select>
      </div>
      <p>Top 100 guests by wins. Fewer matches breaks ties.</p>
      <div className="panel">
        {data ? (
          <Table
            rows={data.map((s) => ({ key: s.id, name: s.name, avatar: s.avatar, stats: s }))}
          />
        ) : (
          <Loading error={error} />
        )}
      </div>
    </div>
  )
}
export function Profile() {
  const active = useStore((s) => s.room),
    me = useStore((s) => s.me)!,
    [name, set] = useState(me.name),
    [avatar, pick] = useState(me.avatar)
  const { data, error } = useData<{
    total: Stat
    games: Partial<Record<Id, Stat>>
    achievements: string[]
  }>('users/me/stats')
  const history = useData<Result[]>('users/me/matches')
  return (
    <div className="wrap page">
      <Back />
      <div className="columns">
        <div className="stack">
          <h1 className="journalName">
            <Avatar i={me.avatar} size={60} />
            Ranger’s journal
          </h1>
          {data ? (
            <>
              <section className="panel stack">
                <h2>
                  <Trophy className="accent" />
                  Statistics
                </h2>
                <Table
                  rows={[
                    { key: 'all', name: 'Overall', stats: data.total },
                    ...ids
                      .filter((k) => data.games[k])
                      .map((k) => ({ key: k, name: games[k].name, stats: data.games[k]! })),
                  ]}
                />
              </section>
              <section className="panel stack">
                <h2>
                  <Award className="accent" />
                  Achievements
                </h2>
                <div className="flex gap-2 flex-wrap">
                  {[
                    'First Victory',
                    'Winning Streak',
                    'Game Explorer',
                    'Word Master',
                    'Mastermind',
                    'Lightning Fast',
                    'Territory King',
                  ].map((b) => (
                    <span
                      className={'badge ' + (data.achievements.includes(b) ? 'earned' : '')}
                      key={b}
                    >
                      {data.achievements.includes(b) ? '✓ ' : ''}
                      {b}
                    </span>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <Loading error={error} />
          )}
          <section className="panel stack">
            <h2>Match history</h2>
            {history.data ? (
              history.data.length ? (
                history.data.map((r) => (
                  <div className="row item" key={r.id}>
                    <div>
                      <strong>{games[r.game].name}</strong>
                      <small>
                        {new Date(r.completed).toLocaleString()} · {Math.round(r.duration / 1000)}s
                      </small>
                      <small>{r.players.map((p) => p.name + ' ' + p.points).join(' / ')}</small>
                    </div>
                    <b>{!r.winners.length ? 'Draw' : r.winners.includes(me.id) ? 'Won' : 'Lost'}</b>
                  </div>
                ))
              ) : (
                <p>No matches yet.</p>
              )
            ) : (
              <Loading error={history.error} />
            )}
          </section>
        </div>
        <div className="panel stack">
          <h3>
            <Settings2 />
            Preferences
          </h3>
          <p>
            Guest records use this browser’s 30-day session. Clearing site data or losing the token
            ends access.
          </p>
          {active ? (
            <small>Leave the room to change your name and avatar.</small>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  login(await api<User>('users/me', { name, avatar }, 'PATCH'))
                  toast.success('Profile updated')
                } catch (e) {
                  failure(e)
                }
              }}
            >
              <input
                aria-label="Username"
                minLength={2}
                maxLength={18}
                value={name}
                onChange={(e) => set(e.target.value)}
              />
              <AvatarPicker value={avatar} choose={pick} />
              <button className="btn secondary">Save profile</button>
            </form>
          )}
          <label>
            Appearance
            <select
              value={me.prefs.appearance}
              onChange={(e) => prefs({ appearance: e.target.value as 'Midnight' | 'Contrast' })}
            >
              <option>Midnight</option>
              <option>Contrast</option>
            </select>
          </label>
          <label className="row">
            Sound effects
            <input
              type="checkbox"
              checked={me.prefs.sound}
              onChange={(e) => prefs({ sound: e.target.checked })}
            />
          </label>
        </div>
      </div>
    </div>
  )
}
