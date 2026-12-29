import { useCollection } from './collections'
import { useDbList, useDbObject, useDbRecord, useRtdb } from './rtdb'
import { computed } from 'vue'

import type { IRecipe } from '@/lib/models'

const RECIPES = 'data/recipes'

export const useRecipesList = () => useDbList<IRecipe>(RECIPES)

export const useRecipe = (id: string) => useDbObject<IRecipe>(`${RECIPES}/${id}`)

/** A recipe that can change, or be missing, while it is shown. */
export const useLinkedRecipe = (id: () => string | undefined) => useDbRecord<IRecipe>(RECIPES, id)

/** Every tag in use, to suggest while editing. */
export const useKnownTags = () => {
  const recipes = useRecipesList()
  return computed(() => [...new Set(recipes.value.flatMap(({ tags }) => tags ?? []))].sort())
}

export const useRecipes = () => {
  const { write } = useRtdb()
  return {
    ...useCollection<IRecipe>(RECIPES),
    // These write one field each, leaving alone what someone else may be changing.
    setFavorite: (id: string, favorite: boolean) => write(`${RECIPES}/${id}/favorite`, favorite),
    setNotes: (id: string, notes: string) => write(`${RECIPES}/${id}/notes`, notes),
    setTags: (id: string, tags: string[]) => write(`${RECIPES}/${id}/tags`, tags)
  }
}
