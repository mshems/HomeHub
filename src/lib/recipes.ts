import type { IRecipe } from './models'

/**
 * Recipes keep their ingredients and steps in `body`, the HTML written by the text editor.
 * These helpers read that text without requiring any particular layout.
 */

export interface RecipeLine {
  kind: 'heading' | 'item' | 'text'
  text: string
  /** Whether this is an item of a numbered list. */
  step: boolean
  /** A step's place in its own list. */
  number?: number
}

const INGREDIENTS = /^ingredients?\b.{0,20}$/i
const STEPS = /^(steps?|directions?|instructions?|methods?|preparation)\b.{0,20}$/i

/** Titles that set a recipe's ingredients and steps apart, as the recipe page looks for them. */
export const isIngredientsTitle = (text: string) => INGREDIENTS.test(text.trim())
export const isStepsTitle = (text: string) => STEPS.test(text.trim())

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  nbsp: ' '
}
const decode = (text: string) =>
  text.replace(/&(#39|\w+);/g, (entity, name) => ENTITIES[name] ?? entity)

const LISTS = ['ul', 'ol']
const isHeading = (tag: string) => /^h[1-6]$/.test(tag)

interface Block {
  kind: RecipeLine['kind']
  text: string
  ordered: boolean
  number?: number
  /** Whether the block sits directly in the body, rather than in a list or quote. */
  topLevel: boolean
  start: number
}

const parseBlocks = (body: string): Block[] => {
  const blocks: Block[] = []
  // `next` is the number the next item of a list takes.
  const open: { tag: string; start: number; next: number }[] = []
  let buffer = ''
  let start = 0
  let newItem = false

  const flush = () => {
    const text = decode(buffer).replace(/\s+/g, ' ').trim()
    buffer = ''
    if (!text) return
    const lists = open.filter(({ tag }) => LISTS.includes(tag))
    const heading = open.some(({ tag }) => isHeading(tag))
    const previous = blocks[blocks.length - 1]
    // Further paragraphs of a list item belong to the same line.
    if (lists.length && !newItem && previous?.kind === 'item') {
      previous.text += ` ${text}`
      return
    }
    newItem = false
    const list = lists[lists.length - 1]
    const ordered = list?.tag === 'ol'
    blocks.push({
      kind: heading ? 'heading' : lists.length ? 'item' : 'text',
      text,
      ordered,
      number: ordered && !heading ? list.next++ : undefined,
      topLevel: open.length <= 1,
      start: open[0]?.start ?? start
    })
  }

  for (const match of body.matchAll(/<(\/?)([a-z][a-z0-9]*)[^>]*>|[^<]+/gi)) {
    const [token, closing, name] = match
    if (!name) {
      if (!buffer) start = match.index!
      buffer += token
      continue
    }
    const tag = name.toLowerCase()
    if (tag === 'br' || tag === 'hr') {
      if (tag === 'hr' || !open.some(({ tag }) => tag === 'li')) flush()
      else buffer += ' '
      continue
    }
    if (!/^(h[1-6]|p|ul|ol|li|blockquote|pre)$/.test(tag)) continue
    flush()
    if (closing) {
      const index = open.map((entry) => entry.tag).lastIndexOf(tag)
      if (index >= 0) open.length = index
      if (tag === 'li') newItem = false
    } else {
      open.push({ tag, start: match.index!, next: Number(/\sstart="(\d+)"/.exec(token)?.[1] ?? 1) })
      if (tag === 'li') newItem = true
    }
  }
  flush()
  return blocks
}

const isTitle = (block: Block, pattern: RegExp) =>
  block.kind !== 'item' && block.topLevel && pattern.test(block.text)

/** The body as plain lines, where numbered list items are the steps. */
export const getRecipeLines = (body = ''): RecipeLine[] =>
  parseBlocks(body).map((block) => {
    const title = isTitle(block, STEPS) || isTitle(block, INGREDIENTS)
    const kind = title ? 'heading' : block.kind
    const step = kind === 'item' && block.ordered
    return { kind, text: block.text, step, number: step ? block.number : undefined }
  })

/**
 * Splits the body around its ingredients so they can sit beside the steps. Returns undefined
 * unless both have a title, with the ingredients first.
 */
export const splitRecipeBody = (body = '') => {
  const blocks = parseBlocks(body)
  const first = blocks.findIndex((block) => isTitle(block, INGREDIENTS))
  if (first < 0) return undefined
  const steps = blocks.slice(first + 1).find((block) => isTitle(block, STEPS))
  if (!steps) return undefined
  return {
    intro: body.slice(0, blocks[first].start),
    ingredients: body.slice(blocks[first].start, steps.start),
    steps: body.slice(steps.start)
  }
}

export interface RecipeFilters {
  term?: string
  tags?: string[]
  favorites?: boolean
}

const matchesNameOrTag = (recipe: IRecipe, term: string) =>
  [recipe.title, ...(recipe.tags ?? [])].some((text) => text.toLowerCase().includes(term))

/** The line of the recipe that a search found, unless its name or a tag already matches. */
export const getSearchMatch = (recipe: IRecipe, search: string) => {
  const term = search.trim().toLowerCase()
  if (!term || matchesNameOrTag(recipe, term)) return undefined
  return getRecipeLines(recipe.body).find(({ text }) => text.toLowerCase().includes(term))?.text
}

export const filterRecipes = (
  recipes: IRecipe[],
  { term = '', tags = [], favorites = false }: RecipeFilters
) => {
  const search = term.trim().toLowerCase()
  return recipes.filter(
    (recipe) =>
      (!favorites || recipe.favorite) &&
      tags.every((tag) => recipe.tags?.includes(tag)) &&
      (!search || matchesNameOrTag(recipe, search) || !!getSearchMatch(recipe, search))
  )
}

/** Every tag in use, most common first. */
export const getTagsByUse = (recipes: IRecipe[]) => {
  const counts = new Map<string, number>()
  for (const tag of recipes.flatMap((recipe) => recipe.tags ?? [])) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([tag]) => tag)
}

export interface PlannedDay {
  /** ISO date */
  id: string
  meals?: Record<string, { recipe?: { id: string } | '' }>
}

/** The next date a recipe is planned for, from today on, and the last one before that. */
export const getPlannedDates = (days: PlannedDay[], recipeId: string, today: string) => {
  const dates = days
    .filter(({ meals }) =>
      Object.values(meals ?? {}).some((meal) => meal?.recipe && meal.recipe.id === recipeId)
    )
    .map(({ id }) => id)
    .sort()
  return {
    next: dates.find((date) => date >= today),
    last: dates.filter((date) => date < today).pop()
  }
}
