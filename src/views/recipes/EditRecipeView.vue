<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import PageContainer from '@/components/layout/PageContainer.vue'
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
const saving = ref(false)
const error = ref('')
const onSave = async (recipe: IRecipe) => {
  if (saving.value) return
  saving.value = true
  error.value = ''
  const destination = parent()
  try {
    if (updating.value) await update(route.query.id as string, recipe)
    else await create(recipe)
    release()
    await exit(destination, { consume: true })
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Unable to save recipe'
  } finally {
    saving.value = false
  }
}

const onBack = () => exit(parent())

type optString = string | undefined

const editedId = route.query.id as optString
const edited = editedId ? getRecipe(editedId) : undefined
const breadcrumbs = computed(() => ({
  Recipes: '/recipes',
  ...(editedId ? { [edited?.value?.title || 'Recipe']: '/recipes/' + editedId } : {})
}))
</script>
<template>
  <PageContainer>
    <AutoBreadcrumbs :page="updating ? 'Edit' : 'New'" :items="breadcrumbs" replace />
    <UnsavedChangesDialog :open="confirmingLeave" @answer="answerLeave" />

    <RecipeEditor
      ref="editor"
      :recipeId="route.query.id as string as optString"
      :knownTags="knownTags"
      :saving="saving"
      :error="error"
      @cancel="onBack"
      @save="(recipe) => onSave(recipe)"
    />
  </PageContainer>
</template>
