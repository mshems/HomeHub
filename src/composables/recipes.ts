import { useCollection } from './collections'
import { useRtdb } from './rtdb'
import { ref as dbRef } from 'firebase/database'
import { computed } from 'vue'
import { useDatabase, useDatabaseList, useDatabaseObject } from 'vuefire'

import type { IRecipe } from '@/lib/models'

export const getRecipesList = () => {
  const db = useDatabase()
  const recipes = useDatabaseList<IRecipe>(dbRef(db, 'data/recipes'))
  return recipes
}

/** Every tag in use, to suggest while editing. */
export const useKnownTags = () => {
  const recipes = getRecipesList()
  return computed(() => [...new Set(recipes.value.flatMap(({ tags }) => tags ?? []))].sort())
}

export const getRecipe = (id: string) => {
  const db = useDatabase()
  const recipe = useDatabaseObject<IRecipe>(dbRef(db, 'data/recipes/' + id))
  return recipe
}

export const useRecipes = () => {
  const { write } = useRtdb()
  return {
    ...useCollection<IRecipe>('data/recipes'),
    setFavorite: (id: string, favorite: boolean) => write(`data/recipes/${id}/favorite`, favorite)
  }
}
