import { z } from 'zod'
export type Settings = Record<string, string | number>
export type Options = Record<string, (string | number)[]>
const rounds = [1, 3, 5],
  timer = [0, 15, 30, 60],
  duration = [120, 60, 180, 300],
  toggle = ['Off', 'On']
export const topics = [
  'General knowledge',
  'Science',
  'Computer science',
  'Mathematics',
  'Geography',
  'Sports',
  'History',
  'Entertainment',
]
function game(
  name: string,
  max: number,
  category: string,
  image: number,
  summary: string,
  rules: string,
  options: Options = {},
) {
  return { name, max, min: 2, category, image, summary, rules, options }
}
export const games = {
  ttt: game(
    'Tic-Tac-Toe',
    2,
    'Quick games',
    0,
    'Race to make a line of three.',
    'Take turns placing X or O in empty squares. Complete a row, column or diagonal to win 3 points. A full grid without a line gives each player 1 point. The starter alternates. A missed turn loses the round.',
    { rounds, timer },
  ),
  hands: game(
    'Stone Paper Scissors',
    2,
    'Quick games',
    4,
    'Read your rival and lock in a hand.',
    'Stone beats scissors, scissors cut paper, paper covers stone. Picks stay hidden until both lock in. A lone response wins on time. Ties replay. Take a majority of decisive rounds.',
    { rounds: [3, 5, 7], timer: [10, 5, 15, 30] },
  ),
  word: game(
    'Letter Rush',
    8,
    'Word games',
    5,
    'Find the shared five-letter word.',
    'Submit up to six English words. Green means exact, gold means elsewhere and grey means no remaining match. Solve in fewer tries, then less time. Each solver scores the number of players minus their zero-based rank each round.',
    { rounds, duration },
  ),
  four: game(
    'Orbit Four',
    2,
    'Strategy',
    6,
    'Drop a disc and line up four.',
    'Select a column with space. Gravity takes your disc to the bottom. Connect four horizontally, vertically or diagonally. Wins earn 3 points and draws 1 each. Starters alternate. A missed turn loses the round.',
    { rounds, timer },
  ),
  lock: game(
    'Lock and Key',
    6,
    'Puzzle games',
    7,
    'Crack a shared secret code.',
    'Try a code, including leading zeroes. Feedback counts exact digits, misplaced digits and misses. Each digit counts once. Unless repeats are on, use distinct digits. Fewest guesses wins, then fastest solve. Unsolved codes earn zero.',
    { digits: [4, 3, 5], repeats: toggle, attempts: [10, 6, 12, 15], duration },
  ),
  snake: game(
    'Snake and Ladder',
    6,
    'Board games',
    8,
    'Roll your way to square 100.',
    'Start at zero. Climb green ladders and slide down red snakes automatically. Overshooting 100 leaves you in place. Land exactly on 100 to win. Enable bonus turns to roll again after a six.',
    { layout: ['Standard', 'Random'], bonus: toggle },
  ),
  chess: game(
    'Chess',
    2,
    'Strategy',
    1,
    'Outmaneuver your rival to checkmate.',
    'White moves first. Select a piece, then a highlighted square. Castle by moving the king two squares. En passant is available immediately after a qualifying double step. Choose a piece on promotion. Checkmate or resignation wins. Stalemate, insufficient material, threefold repetition, 50 quiet moves each and agreed draws end level. Flag fall loses unless the opponent lacks mating material.',
    { clock: [0, 1, 5, 10] },
  ),
  checkers: game(
    'Checkers',
    2,
    'Board games',
    9,
    'Jump, capture and crown your pieces.',
    'Move diagonally forward. Jumps are mandatory, including chained jumps with the same piece. Reaching the far edge crowns a king and ends that turn. Kings also move backward. Capture or block every opponent. Three repetitions or 80 plies without a jump or promotion draw.',
  ),
  fleet: game(
    'Harbor Strike',
    2,
    'Strategy',
    3,
    'Hunt down a hidden fleet.',
    'Place five ships of lengths 5, 4, 3, 3 and 2 horizontally or vertically without overlap. Confirm your layout. Take turns firing once at new coordinates. Sink all five opposing ships first.',
  ),
  memory: game(
    'Memory Match',
    4,
    'Puzzle games',
    10,
    'Flip cards to find every pair.',
    'Reveal two cards per turn. A match earns one point and another turn. A mismatch flips back after a short pause. Most pairs wins. Tied leaders share victory.',
    { size: [16, 24, 36] },
  ),
  hang: game(
    'Hangman Battle',
    6,
    'Word games',
    11,
    'Save your six lives and solve the word.',
    'Choose one unused letter at a time. Reveal every occurrence or lose a life. Solve the word with the most lives remaining, then in the shortest time. Six misses end your run.',
    {
      category: [
        'Mixed',
        'Animals',
        'Countries',
        'Sports',
        'Technology',
        'Food',
        'Movies',
        'Vocabulary',
      ],
      duration,
    },
  ),
  dots: game(
    'Dots and Boxes',
    4,
    'Board games',
    12,
    'Close squares to keep your turn.',
    'Connect neighboring dots vertically or horizontally. Closing a square claims it and grants another turn. A single edge can claim two. Most boxes wins when all edges are drawn.',
    { size: [4, 5, 7] },
  ),
  reaction: game(
    'Reaction Battle',
    8,
    'Quick games',
    13,
    'Wait for green. Tap first.',
    'Tap once when red turns green. Early taps and missed signals score zero. Fastest earns the player count in points, then one fewer per place. Lowest average valid time breaks ties. Network delay affects this casual game.',
    { rounds: [3, 5, 10] },
  ),
  quiz: game(
    'Quiz Battle',
    10,
    'Knowledge games',
    2,
    'Beat the clock in a trivia sprint.',
    'Lock one choice before time runs out. Each correct answer earns 100 plus up to 50 for speed. Review the explanation after each question. Highest total wins.',
    {
      rounds: [5, 10, 20],
      difficulty: ['Easy', 'Medium', 'Hard'],
      category: ['Quick Mix', 'Mixed', ...topics],
      timer: [8, 10, 15, 20, 30],
    },
  ),
  color: game(
    'Color Clash',
    6,
    'Strategy',
    14,
    'Expand your territory one tile at a time.',
    'Claim a highlighted empty square sharing an edge with your territory. Occupied cells cannot change hands. Blocked players are skipped. A timeout claims a legal square automatically. Most cells wins, including shared victories.',
    { size: [10, 15], obstacles: toggle, timer },
  ),
}
export type Id = keyof typeof games
export const ids = Object.keys(games) as Id[]
export const gameId = z.enum(ids as [Id, ...Id[]])
export function defaults(id: Id): Settings {
  return Object.fromEntries(Object.entries(games[id].options).map(([k, a]) => [k, a[0]]))
}
export const identity = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(18)
      .regex(/^[\p{L}\p{N}_ -]+$/u),
    avatar: z.number().int().min(0).max(11),
  })
  .strict()
export const preferences = z.object({
  sound: z.boolean(),
  appearance: z.enum(['Midnight', 'Contrast']),
})
export type User = z.infer<typeof identity> & {
  id: string
  prefs: z.infer<typeof preferences>
  achievements: string[]
}
export type Player = Pick<User, 'id' | 'name' | 'avatar'> & {
  online: boolean
  ready: boolean
  score: number
  joined: number
  departed?: boolean
}
export type Message = { text: string; time: number; name?: string; avatar?: number }
export type Stat = {
  played: number
  wins: number
  losses: number
  draws: number
  high: number
  last: number
}
export type Entry = Stat & Pick<User, 'id' | 'name' | 'avatar'>
export type Result = {
  id: string
  roomId: string
  game: Id
  players: (Pick<User, 'id' | 'name' | 'avatar'> & { points: number; badges: string[] })[]
  winners: string[]
  reason: string
  duration: number
  completed: number
  status: 'FINISHED'
}
export type Action = { kind?: string; at?: number; to?: number; value?: string; vertical?: boolean }
export interface GameView {
  turn: number
  points: number[]
  round: number
  phase: string
  winners: number[] | null
  reason: string
  remaining: number | null
  board: unknown
  metrics: string[]
  elapsed: number
}
export interface RoomView {
  code: string
  game: Id
  host: string
  capacity: number
  settings: Settings
  players: Player[]
  status: 'WAITING' | 'READY' | 'PLAYING' | 'FINISHED' | 'CLOSED'
  revision: number
  seq: number
  matchId: string
  gameView: GameView | null
  chat: Message[]
  votes: string[]
  paused: boolean
}
export const moveSchema = z
  .object({
    kind: z.string().max(24).optional(),
    at: z.number().int().min(0).max(255).optional(),
    to: z.number().int().min(0).max(255).optional(),
    value: z.string().max(16).optional(),
    vertical: z.boolean().optional(),
  })
  .strict()
export const symbols = ['◆', '●', '▲', '★', '✚', '⬢', '♦', '♠', '♥', '☀']
export const colors = [
  '#ff5361',
  '#38bdf8',
  '#fbbf24',
  '#4ade80',
  '#c084fc',
  '#fb923c',
  '#67e8f9',
  '#f472b6',
  '#a3e635',
  '#e2e8f0',
]
