import { useCollection } from './collections'
import { useDbList, useDbObject, useRtdb } from './rtdb'
import { computed } from 'vue'

import type { IRecipe } from '@/lib/models'

const RECIPES = 'data/recipes'

export const useRecipesList = () => useDbList<IRecipe>(RECIPES)

export const useRecipe = (id: string) => useDbObject<IRecipe>(`${RECIPES}/${id}`)

/** Every tag in use, to suggest while editing. */
export const useKnownTags = () => {
  const recipes = useRecipesList()
  return computed(() => [...new Set(recipes.value.flatMap(({ tags }) => tags ?? []))].sort())
}

export const useRecipes = () => {
  const { write } = useRtdb()
  return {
    ...useCollection<IRecipe>(RECIPES),
    setFavorite: (id: string, favorite: boolean) => write(`${RECIPES}/${id}/favorite`, favorite)
  }
}
