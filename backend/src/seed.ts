import { arithmetic } from './data/arithmetic'
import 'dotenv/config'
import mongoose from 'mongoose'
import { validateBank, bank } from './data/quiz'
import { dictionary, targets, categories } from './data/words'
import { connect } from './db'
const questions = validateBank()
if (!targets.length || !targets.every((t) => dictionary.has(t))) throw Error('Invalid answer pool')
try {
  await connect()
  const source = mongoose.connection.collection('game_data')
  for (const [key, content] of Object.entries({
    quiz: bank,
    arithmetic,
    words: [...dictionary],
    targets,
    categories,
  })) {
    await source.updateOne({ key }, { $set: { key, content } }, { upsert: true })
  }
  console.log('Ready:', questions, 'questions,', dictionary.size, 'words. Indexes initialized.')
} finally {
  await mongoose.disconnect()
}
