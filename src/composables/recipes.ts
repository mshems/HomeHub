import { useCollectionWriter } from './collections'
import { useDbList, useDbObject, useDbRecord, useRtdb } from './rtdb'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

import type { IRecipe } from '@/lib/models'

const RECIPES = 'data/recipes'

/** Every recipe. Nothing is read until `enabled`. */
export const useRecipesList = (enabled: MaybeRefOrGetter<boolean> = true) =>
  useDbList<IRecipe>(() => (toValue(enabled) ? RECIPES : undefined))

export const useRecipe = (id: string) => useDbObject<IRecipe>(`${RECIPES}/${id}`)

/** A recipe that can change, or be missing, while it is shown. */
export const useLinkedRecipe = (id: () => string | undefined) => useDbRecord<IRecipe>(RECIPES, id)

/** Every tag in use, to suggest while editing. Nothing is read until `enabled`. */
export const useKnownTags = (enabled: MaybeRefOrGetter<boolean> = true) => {
  const recipes = useRecipesList(enabled)
  return computed(() => [...new Set(recipes.value.flatMap(({ tags }) => tags ?? []))].sort())
}

/** The means to change recipes, without loading them. */
export const useRecipes = () => {
  const { write } = useRtdb()
  return {
    ...useCollectionWriter(RECIPES),
    // These write one field each, leaving alone what someone else may be changing.
    setFavorite: (id: string, favorite: boolean) => write(`${RECIPES}/${id}/favorite`, favorite),
    setNotes: (id: string, notes: string) => write(`${RECIPES}/${id}/notes`, notes),
    setTags: (id: string, tags: string[]) => write(`${RECIPES}/${id}/tags`, tags)
  }
}
