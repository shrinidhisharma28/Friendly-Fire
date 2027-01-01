import 'dotenv/config'
import { createApp } from './app'
import { connect, Repository } from './db'
import { validateBank } from './data/quiz'
validateBank()
const memory = process.env.MEMORY_ONLY === 'true'
if (!memory)
  try {
    await connect()
  } catch {
    console.error('Cannot reach MongoDB. Start MongoDB and check MONGODB_URI.')
    process.exit(1)
  }
else console.warn('Temporary mode. Profiles and results will be lost on restart.')
const { http } = createApp(new Repository(memory))
const port = Number(process.env.PORT || 5000)
http.listen(port, () => console.log('Friendly Fire listening on port', port))
