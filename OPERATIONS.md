# Running Friendly Fire

## Local setup

Run the commands in the README from the repository root. Both environment files are optional for a local development run with the default MongoDB address. Run the setup command to keep the same session signing key across restarts. Use `docker start friendly-mongo` on later launches if you used Docker. If MongoDB runs as a Windows service, start it in Services or run `Start-Service MongoDB` in an elevated PowerShell window. Use only one service on port 27017.

Use a private window or a second browser profile for the second player. Two tabs in the same profile share guest credentials. Only one live socket per guest is accepted. Each browser needs a unique nickname within the room. Room codes and invitation links grant a seat when available. Never share your session token. There is no public matchmaking, registration or account recovery.

For another device, localhost will refer to that device. Build with both VITE URLs empty for same-origin HTTP and WebSocket requests, set CLIENT_URL to the exact address used by every player, then run the built server. A production deployment needs a TLS reverse proxy with WebSocket upgrades on /socket.io, a private database and a strong SESSION_SECRET. Allowlist your public origin with CLIENT_URL. Set NODE_ENV=production and restart. Never expose database credentials or the signing secret in VITE variables. Browser builds bake in VITE values. Rebuild after changing them.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The unit and integration suite uses real local sockets with isolated in-memory repositories by default. Set TEST_MONGODB_URI to a disposable MongoDB database to enable the additional persistence test. Browser tests start a separate production server on port 5000. Stop any other instance first. They use temporary storage by default. Set E2E_MONGO=1 and MONGODB_URI to a disposable database to run them against MongoDB. They create real guest records. Set CHROMIUM_PATH only to use an existing browser executable. Run `npm run format` for Prettier.

Example PowerShell settings for database tests follow.

```powershell
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/friendly-test"
$env:MONGODB_URI = $env:TEST_MONGODB_URI
$env:E2E_MONGO = "1"
npm test
npm run test:e2e
```

## Storage and sessions

- The guest API issues a random UUID and an HMAC-signed bearer credential valid for 30 days. The client stores it in local storage and sends it in the Authorization header and Socket.IO handshake. Only the signed credential can recover the session. Deleting site data, rotating the signing key or token expiry prevents recovery. Stats stay in MongoDB with that guest ID. Other guests may see the chosen name and avatar on leaderboards. Browser storage is accessible to same-origin scripts. Keep the origin isolated, apply a strict script policy and use HTTPS.
- The default service requires MongoDB. Startup reports a connection failure if it cannot reach the database. The API reports degraded health during outages. Completed results retry in memory every ten seconds. The unique match ID and upserts prevent double counting. Derived aggregates are rebuilt from a guest’s recorded matches, which suits small groups. A crash during an outage may lose unsaved results. For a local disposable session set MEMORY_ONLY=true. This discards all data on restart.
- The seed script validates and upserts local word and quiz snapshots and initializes database indexes. The runtime reads the packaged versions for immediate play and keeps private answers on the server. Rerun the seed and rebuild after editing data. The curated question bank has 20 prompts per subject plus 120 programmatically checked arithmetic questions. Matches choose one mathematics set to balance the subjects. Easy mode samples distractors within the subject, medium selects similarly sized responses and hard reverses the associations. Each includes a review note.
- Rooms, pending results, readiness, chat, votes, deadlines and connection IDs are process-local. Active matches do not survive restarts. The default expiry is 30 minutes of inactivity. For multiple hosts, replace the maps in Rooms with atomic shared room storage and membership locks, assign a single owner to each deadline, move retries to durable storage, and use a Socket.IO Redis adapter. An adapter alone will not synchronize game engines.
- Session points in the room accumulate raw match scores. Global and game rankings sort by wins, then fewer matches. A win shared by tied leaders counts for each. A draw without winners counts for each player as a draw. Lifetime stats and achievements update once at completion. Chat is capped at 240 characters and the last 50 messages. FILTER_CHAT=false disables the basic English word filter.

## Jungle assets and quiz maintenance

- The bundled illustrations and sprite sheet are in `frontend/public/jungle`. The matching pixel rectangles live in `frontend/src/animals.json`. Keep the existing integer IDs stable. The artwork provides one static pose per character. CSS handles movement and readiness.
- Quick Mix uses the backend-only `backend/src/data/quick-mix.json`. The server validates it on startup. Add equal numbers of questions to each topic and use unique IDs. Each answer is a zero-based option index. Rebuild the backend to refresh the packaged bank. The seed script remains optional for this preset.
- Quick Mix has 5, 10 or 20 rounds with an equal number from each topic. One shared server-side deck handles the entire room. Each room remembers the previous deck to avoid repeats. The answer is revealed at timeout or when all submissions arrive. The reveal lasts two seconds, while the original custom quiz keeps its longer reveal.
- Reconnect keeps the current session. Opening a second tab in the same profile cannot create a second seat. Use separate browser profiles to test multiplayer.

## Match policies

All games have full instructions on their setup page and in the room’s Rules dialog. The host can revise capacity and settings in the waiting room, clearing readiness. All participants including the host must ready up. Rematches require unanimous consent. Returning to waiting resets the current match for everyone. Leaving a live match forfeits it. In games with more than two players the leading remaining player or players win the shortened match. After a permanent departure, the first available remaining player hosts. A 60-second connection grace period protects the seat. Turn-based games pause their clocks while someone is missing. Simultaneous games keep their deadlines. A timed game can finish before the grace period ends.

- Tic-Tac-Toe and Orbit Four use a capped series with alternating starters, three points for a win and one each for a draw. Stone Paper Scissors plays to a majority of decisive rounds. Two missed choices tie.
- Letter Rush, Lock and Key and Hangman Battle give each solver the player count less the number of strictly better solvers. Unsolved attempts earn zero. Fewer attempts or more lives takes priority over elapsed milliseconds. Equal performances share points. Repeated characters consume exact matches first. Numerical feedback gives counts only. One round of the word race has six attempts.
- Chess uses chess.js and retains move history. In standard tournament chess threefold repetition and 50 moves by each side without a capture or pawn move are normally claimable, with automatic draws at fivefold repetition or 75 moves. Friendly Fire automatically takes the earlier claim on behalf of either player. Stalemate, insufficient material and agreement also draw. A timeout normally loses. A bare opposing king, global insufficient material or a lone minor against a bare king draws. This material test does not search every possible legal continuation in unusual locked positions.
- American checkers enforces forward jumps for men and both directions for kings. Crowning ends the move. Three occurrences of the same board and side to move or 80 plies without a capture or crowning draw.
- Reaction Battle uses monotonic server time from issuing the green signal to receipt of a tap. Round-trip time is diagnostic only. Network paths and browser scheduling affect results. This is a casual game. Early taps and missed signals earn no points. Equal totals use average valid reaction time.
- Letter Rush, Orbit Four and Harbor Strike use original names, visual treatments and controls for the five-letter, gravity alignment and naval deduction games. The artwork is original. Web Audio synthesizes short interface effects locally. The filtered five-letter list includes its source license in backend/src/data. The UI uses the Inter variable font and a local Latin subset of Jersey 10. The latter's OFL licence is in frontend/public/jungle/jersey-license.txt. The remaining dependencies carry their own licenses.

## Where to read the code

Start with shared/src/index.ts for the catalogue, settings and public protocol. Follow the player’s intention through frontend/src/state.ts, backend/src/rooms.ts and backend/src/games/index.ts. Each game inherits common action validation, timing, scoring, pause and forfeit behavior. A new instance initializes a fresh match. Only the result of view(playerIndex) enters room-data. Type-only references to board return types disappear from frontend output. The server enforces game phase, match ID and per-player action sequence. Independent simultaneous actions keep separate sequences until a phase change. Room revisions cover broadcasts. Other named events signal changes. Frontend controls never submit scores or player IDs.

REST responses use data on success and error on failure. POST /api/guests creates the guest session. GET /api/health and /api/games are public, as are /api/games/:id, /api/leaderboards and /api/leaderboards/:id. GET or PATCH /api/users/me and GET /api/users/me/stats or /api/users/me/matches require bearer authentication. No live moves go through REST.
