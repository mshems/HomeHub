export type TransactionType = 'credit' | 'debit' | 'neutral'

export interface ITransaction {
  id: string
  amount: number | undefined
  category: string
  name: string
  notes: string
  paid_by: string
  timestamp: number
  confirmed?: boolean
  recurrenceId?: string
  /** Originally scheduled time of the occurrence; `timestamp` can be edited independently. */
  occurrenceTimestamp?: number
}

export interface IRecurringOccurrence extends ITransaction {
  confirmed: boolean
}

export interface IRecurringTransaction extends ITransaction {
  rrule: string
  endDate?: number
  /** The IANA timezone its dates are in, or the viewer's for those saved without one. */
  timeZone?: string
  excludedOccurrences?: Record<string, true>
  /** Standalone transaction IDs, keyed like `excludedOccurrences`. */
  occurrenceTransactions?: Record<string, string>
}

export interface IUser {
  priority: number
  id: string
  color: string
  email: string
  name: string
}

export interface ICategory {
  id: string
  name: string
  icon: string
  color: string
  type: 'need' | 'want' | 'save'
}

export interface IBudget {
  id: string
  name: string
  amount: number
}

/** @deprecated Only for `IRecipe.ingredients`, which is unused. */
export interface IIngredient {
  name: string
  quantity: string | undefined
  unit: string | undefined
}

/** @deprecated Only for `IRecipe.steps`, which is unused. */
export interface IStep {
  text: string
}

export interface IRecipe {
  id: string
  title: string
  favorite: boolean
  /** @deprecated Unused. Ingredients are part of `body`; older recipes may still have this saved. */
  ingredients?: IIngredient[]
  /** @deprecated Unused. Steps are part of `body`; older recipes may still have this saved. */
  steps?: IStep[]
  /** The whole recipe, ingredients and steps included, as the HTML written by the text editor. */
  body: string
  image: string | undefined
  link: string | undefined
  notes: string | undefined
  tags: string[]
  created: number
  lastUpdated: number
}

export type RecipeSortType = 'alphabetical' | 'lastUpdated'
export type RecipeSortDirection = 'asc' | 'desc'

export interface IRecipeBrief {
  id: string
  title: string
}

export interface IMeal {
  id: string
  label: string
  meal: 'breakfast' | 'lunch' | 'dinner' | 'prep' | 'other'
  recipe: IRecipeBrief | undefined
  notes: string | undefined
  link: string | undefined
}
