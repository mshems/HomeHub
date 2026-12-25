<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import RecipeEditor from '@/components/recipes/editor/RecipeEditor.vue'
import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import UnsavedChangesDialog from '@/components/ui/dialog/UnsavedChangesDialog.vue'
import { useNavigation, useUnsavedChanges } from '@/composables/navigation'
import { getRecipe, getRecipesList, useRecipes } from '@/composables/recipes'
import type { IRecipe } from '@/lib/models'

const route = useRoute()
const updating = computed(() => !!route.query.id)

// Get all recipes and extract unique tags
const recipes = getRecipesList()
const knownTags = computed(() => {
  const allTags = recipes.value.flatMap((recipe) => recipe.tags || [])
  return [...new Set(allTags)].sort()
})

const editor = ref<InstanceType<typeof RecipeEditor>>()
const {
  open: confirmingLeave,
  answer: answerLeave,
  release
} = useUnsavedChanges(() => !!editor.value?.dirty)
const { exit } = useNavigation()

// The editor was opened from somewhere; this is only where to go if it was opened directly.
const parent = () => (updating.value ? `/recipes/${route.query.id}` : '/recipes')

const { create, update } = useRecipes()
let saving = false
const onSave = async (recipe: IRecipe) => {
  if (saving) return
  saving = true
  const destination = parent()
  try {
    if (updating.value) await update(route.query.id as string, recipe)
    else await create(recipe)
    release()
    await exit(destination, { consume: true })
  } catch {
    console.log('error')
  } finally {
    saving = false
  }
}

const onBack = () => exit(parent())

type optString = string | undefined

const breadcrumbs: Record<string, string> = {
  Recipes: '/recipes'
}
if (updating.value) {
  const id = route.query.id as string
  const recipe = getRecipe(id)
  breadcrumbs[recipe.value?.title || 'Recipe'] = '/recipes/' + id
}
</script>
<template>
  <div class="container flex max-w-[800px] flex-col gap-5 py-8">
    <AutoBreadcrumbs :page="updating ? 'Edit' : 'New'" :items="breadcrumbs" no-dashboard replace />
    <UnsavedChangesDialog :open="confirmingLeave" @answer="answerLeave" />

    <RecipeEditor
      ref="editor"
      :recipeId="route.query.id as string as optString"
      :knownTags="knownTags"
      @cancel="onBack"
      @save="(recipe) => onSave(recipe)"
    />
  </div>
</template>
