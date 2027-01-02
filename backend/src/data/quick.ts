import { z } from 'zod'
import { shuffle } from '../games/base'
import data from './quick-mix.json'
const topics = ['Everyday', 'Animals', 'Numbers and shapes', 'Words', 'Our world'] as const
const short = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .refine((s) => s.split(/\s+/).length <= limit)
const distinct = (xs: string[]) =>
  new Set(xs.map((s) => s.toLowerCase().replace(/\s+/g, ' ').trim())).size === xs.length
const schema = z.object({
  id: z.string().regex(/^qm-[a-z]+-\d+$/),
  topic: z.enum(topics),
  prompt: short(12),
  options: z.array(short(3)).length(4).refine(distinct),
  answer: z.number().int().min(0).max(3),
  explanation: short(15),
})
export function validateQuick(input: unknown) {
  const rows = z.array(schema).min(100).parse(input)
  const groups = topics.map((topic) => rows.filter((q) => q.topic === topic))
  if (
    !distinct(rows.map((q) => q.id)) ||
    !distinct(rows.map((q) => q.prompt)) ||
    groups.some((g) => g.length !== rows.length / topics.length)
  )
    throw new Error('Quick Mix needs unique questions and balanced topics.')
  return groups
}
// Validate once at startup, before the HTTP server opens.
const groups = validateQuick(data)
export function quickDeck(rounds: number, previous: readonly string[] = []) {
  const seen = new Set(previous)
  return shuffle(
    groups.flatMap((group) => {
      const candidates = shuffle([...group]).sort(
        (a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)),
      )
      return candidates.slice(0, rounds / groups.length).map((q) => {
        const options = shuffle([...q.options])
        return { ...q, options, answer: options.indexOf(q.options[q.answer]) }
      })
    }),
  )
}
