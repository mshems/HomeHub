import { getTransactionAmount } from '@/lib/balance'
import type { ICategory, ITransaction } from '@/lib/models'

export interface INameSuggestion {
  name: string
  category: string
}

interface IPastName extends INameSuggestion {
  count: number
  latest: number
}

/** How many of a name's latest transactions decide its category, so that it can change. */
const RECENT = 5
/** The share of similar transactions that have to agree on a category. */
const AGREEMENT = 0.6

const normalize = (name: string | undefined) => (name ?? '').trim().replace(/\s+/g, ' ')
const toKey = (name: string | undefined) => normalize(name).toLowerCase()

const fillerWords = new Set(['and', 'the', 'for', 'from', 'with'])
const singular = (word: string) =>
  word.length > 3 ? word.replace(/ies$/, 'y').replace(/([^s])s$/, '$1') : word
/** The words that say something about a name, without store numbers and the like. */
const getWords = (name: string | undefined) => [
  ...new Set(
    (toKey(name).match(/[\p{L}\p{N}'’&]+/gu) ?? [])
      .filter((word) => word.length > 2 && !/^\d+$/.test(word) && !fillerWords.has(word))
      .map(singular)
  )
]

/** The most common value, or of those equally common, the one that comes first. */
const getMostCommon = (values: string[]) => {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))
}

/** Past money in or out, latest first. What is known of one says little about the other. */
const getPast = (transactions: ITransaction[], credit: boolean) =>
  transactions
    .filter(({ amount, name }) => {
      const value = getTransactionAmount(amount)
      return !!value && value > 0 === credit && !!normalize(name)
    })
    .sort((a, b) => b.timestamp - a.timestamp)

/** The distinct names of past transactions, ignoring case and extra spaces. */
export const getPastNames = (transactions: ITransaction[], credit: boolean): IPastName[] => {
  const names = new Map<string, ITransaction[]>()
  for (const transaction of getPast(transactions, credit)) {
    const key = toKey(transaction.name)
    const same = names.get(key)
    if (same) same.push(transaction)
    else names.set(key, [transaction])
  }
  return [...names.values()].map((same) => ({
    name: normalize(same[0].name),
    category: getMostCommon(same.slice(0, RECENT).map(({ category }) => category))[0],
    count: same.length,
    latest: same[0].timestamp
  }))
}

/**
 * Past names to complete `text` with: those that start with it, then those with a word that does.
 * The most used come first.
 */
export const suggestNames = (past: IPastName[], text: string, limit = 5): INameSuggestion[] => {
  const typed = toKey(text)
  if (!typed) return []
  const getRank = (name: string) => {
    const key = toKey(name)
    if (key.startsWith(typed)) return 0
    return key.includes(` ${typed}`) ? 1 : 2
  }
  return past
    .map((entry) => ({ ...entry, rank: getRank(entry.name) }))
    .filter(({ name, rank }) => rank < 2 && normalize(name) !== normalize(text))
    .sort((a, b) => a.rank - b.rank || b.count - a.count || b.latest - a.latest)
    .slice(0, limit)
    .map(({ name, category }) => ({ name, category }))
}

/**
 * The category that `name` most likely belongs to, if there is a good guess: that of the same name
 * before, then of names that share its words, then one that is itself named.
 */
export const suggestCategory = (
  past: IPastName[],
  name: string,
  categories: ICategory[],
  credit: boolean
): string | undefined => {
  const exists = (id: string) => categories.some((category) => category.id === id)
  const key = toKey(name)
  const same = past.find((entry) => toKey(entry.name) === key)
  if (same && exists(same.category)) return same.category

  const words = getWords(name)
  // Each name counts once, so that a frequent one does not decide for all that share a word.
  const votes = words.flatMap((word) => {
    const matches = past.filter(
      (entry) => exists(entry.category) && getWords(entry.name).includes(word)
    )
    if (!matches.length) return []
    const [category, count] = getMostCommon(matches.map((entry) => entry.category))
    return [{ category, share: count / matches.length }]
  })
  if (votes.length) {
    const shares = new Map<string, number>()
    for (const { category, share } of votes) {
      shares.set(category, (shares.get(category) ?? 0) + share)
    }
    const [category, share] = [...shares].reduce((best, entry) =>
      entry[1] > best[1] ? entry : best
    )
    if (share / votes.length >= AGREEMENT) return category
  }

  // Money in is income unless history says otherwise.
  if (credit) return undefined
  return categories.find(
    (category) =>
      category.id !== 'income' && getWords(category.name).some((word) => words.includes(word))
  )?.id
}
