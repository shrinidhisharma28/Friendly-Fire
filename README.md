# Friendly Fire · Jungle Arena

## Moss vs Fox

Tap the two rivals on the title screen or focus them with Tab and press Enter to clash swords. The new emblem, open meadow, simplified game lodge and moonlit camp are bundled locally. The Hangman hunter and Reaction Battle buzzer appear on both the shelves and game setup screens. Your existing player identities and all 15 games stay available.

## Try the updated arena

On the home screen select **Play Games**, enter a name, then choose one of the 12 animals. Use the shelf arrows or search to find **Quiz Battle**. Create a room and share a link from the invite stump. Each player marks themselves ready, including the host. Start Match works as soon as all joined players are ready and the minimum is met.

Quick Mix starts with five questions at eight seconds each. Choose a different category to access the original difficulty settings. Use keys 1–4 or tap an answer. Check the recap under the final board. Settings include reduced motion and sound controls.

## Local installation

Play 15 real-time games in private rooms. Install Node.js 22.14+ (24 recommended), npm and MongoDB 7+ or Docker. From the project root, install dependencies and create both environment files. These commands work in PowerShell and Bash.

```sh
npm ci --include=dev
node -e "const fs=require('node:fs');for(const p of ['','frontend/'])if(!fs.existsSync(p+'.env'))fs.writeFileSync(p+'.env',fs.readFileSync(p+'.env.example','utf8').replace('replace-with-a-secure-random-secret',require('node:crypto').randomBytes(32).toString('hex')))"
```

Start your local MongoDB service or run this container once. For Atlas, change MONGODB_URI instead.

```sh
docker run -d --name friendly-mongo -p 127.0.0.1:27017:27017 -v friendly-data:/data/db mongo:7
```

Seed the datasets, then launch both servers.

```sh
npm run seed
npm run dev
```

Open http://localhost:5173 in normal and private windows. Pick different names. Create a room, join by code and ready both players. The host starts.

## Production

Stop development first. Build and serve at http://localhost:5000.

```sh
npm run build
npm start
```

See [Operations](OPERATIONS.md) for deployment, testing and game policies.

## Updating an existing copy

Keep your existing environment files, Git history and hosting configuration. Copy these source files into the repository root. No new secret or database migration is needed. Run the build and deploy both the backend and frontend together during a quiet period. An older backend will reject the new Quick Mix settings. An in-memory game ends when its server restarts.

To preview without a database, use the temporary local mode below from the repository root.

```powershell
npm run build
$env:MEMORY_ONLY = "true"
npm start
```

In Bash use `MEMORY_ONLY=true npm start` after building. Open http://localhost:5000. Temporary mode loses its data on restart. Use it only for local testing.
