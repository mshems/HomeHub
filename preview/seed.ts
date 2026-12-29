// Made-up sample data, dated relative to today so every screen has something to show.
import { DateTime } from 'luxon'

export const PREVIEW_PASSWORD = 'preview'

export const previewUsers = {
  alex: { name: 'Alex', email: 'alex@preview.test', color: '#0ea5e9', priority: 1 },
  sam: { name: 'Sam', email: 'sam@preview.test', color: '#a855f7', priority: 2 }
}

const category = (name: string, type: 'need' | 'want' | 'save', color: string) => ({
  name,
  type,
  color,
  icon: name.toLowerCase()
})

const categories = {
  groceries: category('Groceries', 'need', '#94a3b8'),
  home: category('Home', 'need', '#3b82f6'),
  utilities: category('Utilities', 'need', '#ef4444'),
  transportation: category('Transportation', 'need', '#64748b'),
  health: category('Health', 'need', '#db2777'),
  pets: category('Pets', 'need', '#854d0e'),
  restaurants: category('Restaurants', 'want', '#94a3b8'),
  activities: category('Activities', 'want', '#84cc16'),
  travel: category('Travel', 'want', '#0ea5e9'),
  gifts: category('Gifts', 'want', '#9333ea'),
  subscriptions: category('Subscriptions', 'want', '#71717a'),
  other: category('Other', 'want', '#f59e0b'),
  income: category('Income', 'save', '#22c55e'),
  transfer: category('Transfer', 'save', '#71717a')
}

// [day of month, name, category, amount, payer]
const monthly: [number, string, keyof typeof categories, number, string][] = [
  [1, 'Paycheck', 'income', 3200, 'alex'],
  [1, 'Paycheck', 'income', 2900, 'sam'],
  [2, 'Farmers market', 'groceries', -64.2, 'sam'],
  [5, 'Electric bill', 'utilities', -112.45, 'joint-account'],
  [8, 'Gas', 'transportation', -48.1, 'alex'],
  [9, 'Weekly groceries', 'groceries', -143.87, 'joint-account'],
  [12, 'Thai takeout', 'restaurants', -38.5, 'alex'],
  [15, 'Vet visit', 'pets', -86, 'sam'],
  [18, 'Weekly groceries', 'groceries', -131.02, 'joint-account'],
  [20, 'Climbing gym', 'activities', -55, 'sam'],
  [23, 'Pharmacy', 'health', -22.79, 'alex'],
  [26, 'Brunch', 'restaurants', -47.6, 'joint-account']
]

const illustration = (emoji: string, background: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><rect width="400" height="240" fill="${background}"/><text x="200" y="155" font-size="96" text-anchor="middle">${emoji}</text></svg>`
  )}`

export const createSeed = (now = DateTime.now()) => {
  const transactions: Record<string, object> = {}
  for (let ago = 0; ago < 6; ago++) {
    const month = now.startOf('month').minus({ months: ago })
    // The current month only has what has happened so far.
    const lastDay = ago ? month.daysInMonth! : now.day
    monthly.forEach(([day, name, categoryId, amount, payer], index) => {
      if (day > lastDay) return
      // Vary expenses between months so charts and trends are not flat.
      const scale = amount < 0 ? 1 + ((ago * 7 + index) % 5) / 10 : 1
      transactions[`tx-${ago}-${index}`] = {
        name,
        category: categoryId,
        amount: Math.round(amount * scale * 100) / 100,
        paid_by: payer,
        notes: '',
        timestamp: month.set({ day, hour: 12 }).toSeconds()
      }
    })
  }

  const recurrence = (
    day: number,
    name: string,
    categoryId: keyof typeof categories,
    amount: number,
    rrule = `FREQ=MONTHLY;BYMONTHDAY=${day}`
  ) => ({
    name,
    category: categoryId,
    amount,
    rrule,
    paid_by: 'joint-account',
    notes: '',
    timestamp: now.startOf('month').minus({ months: 5 }).set({ day, hour: 9 }).toSeconds()
  })

  const item = (text: string) => `<li><p>${text}</p></li>`
  const recipe = (
    title: string,
    daysAgo: number,
    tags: string[],
    ingredients: [string, string, string][],
    steps: string[],
    extra: { image?: string; favorite?: boolean; notes?: string; link?: string } = {},
    headings = true
  ) => ({
    title,
    tags,
    favorite: false,
    // Ingredients and steps are both written in the body, with or without headings.
    body: [
      headings ? '<h2>Ingredients</h2>' : '',
      `<ul>${ingredients.map((parts) => item(parts.filter(Boolean).join(' '))).join('')}</ul>`,
      headings ? '<h2>Steps</h2>' : '',
      `<ol>${steps.map(item).join('')}</ol>`
    ].join(''),
    created: now.minus({ days: daysAgo + 30 }).toSeconds(),
    lastUpdated: now.minus({ days: daysAgo }).toSeconds(),
    ...extra
  })

  const recipes = {
    tacos: recipe(
      'Black Bean Tacos',
      1,
      ['dinner', 'vegetarian', 'quick'],
      [
        ['2', 'can', 'black bean'],
        ['8', '', 'corn tortilla'],
        ['1', '', 'avocado'],
        ['1/2', 'cup', 'salsa']
      ],
      ['Warm the beans with cumin.', 'Toast the tortillas.', 'Assemble and serve.'],
      {
        image: illustration('🌮', '#fde68a'),
        favorite: true,
        notes: 'Double the salsa.\nLeftover beans keep three days.'
      }
    ),
    soup: recipe(
      'Tomato Soup',
      4,
      ['lunch', 'soup'],
      [
        ['2', 'lb', 'tomato'],
        ['1', '', 'onion'],
        ['3', 'clove', 'garlic'],
        ['2', 'cup', 'vegetable stock']
      ],
      ['Roast the vegetables.', 'Blend with the stock.', 'Simmer for ten minutes.'],
      { image: illustration('🍅', '#fecaca') }
    ),
    oats: recipe(
      'Overnight Oats',
      12,
      ['breakfast', 'make-ahead'],
      [
        ['1/2', 'cup', 'rolled oats'],
        ['1/2', 'cup', 'milk'],
        ['1', 'tbsp', 'chia seed']
      ],
      ['Stir everything together.', 'Refrigerate overnight.'],
      { link: 'https://example.com/overnight-oats' },
      false
    )
  }

  const meal = (label: string, type: string, recipeId?: keyof typeof recipes, notes = '') => ({
    label,
    meal: type,
    notes,
    link: '',
    ...(recipeId ? { recipe: { id: recipeId, title: recipes[recipeId].title } } : {})
  })

  const plan = [
    [0, meal('Black Bean Tacos', 'dinner', 'tacos')],
    [0, meal('Overnight Oats', 'breakfast', 'oats')],
    [1, meal('Tomato Soup', 'lunch', 'soup')],
    [2, meal('Leftovers', 'dinner', undefined, 'Clear out the fridge')],
    [-1, meal('Chop vegetables', 'prep')]
  ] as const

  const mealprep: Record<string, { meals: Record<string, object> }> = {}
  plan.forEach(([offset, planned], index) => {
    const date = now.plus({ days: offset }).toISODate()!
    mealprep[date] ??= { meals: {} }
    mealprep[date].meals[`meal-${index}`] = planned
  })

  return {
    data: {
      users: {
        ...previewUsers,
        'joint-account': { name: 'Joint account', email: '', color: '#22c55e', priority: 0 }
      },
      finance: {
        categories,
        transactions,
        budgets: {
          spending: { name: 'Spending', amount: 3500 },
          home: { name: 'Home', amount: 1900 },
          groceries: { name: 'Groceries', amount: 400 },
          utilities: { name: 'Utilities', amount: 200 },
          restaurants: { name: 'Restaurants', amount: 75 }
        },
        recurrences: {
          rent: recurrence(1, 'Rent', 'home', -1850),
          internet: recurrence(7, 'Internet', 'utilities', -65),
          streaming: recurrence(14, 'Streaming', 'subscriptions', -15.99)
        }
      },
      recipes,
      mealprep
    }
  }
}
