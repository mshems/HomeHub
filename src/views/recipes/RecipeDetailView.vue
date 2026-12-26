<script setup lang="ts">
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import RecipeDetails from '@/components/recipes/RecipeDetails.vue'
import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import { Button } from '@/components/ui/button'
import { useAddMeal } from '@/composables/mealprep'
import { useNavigation } from '@/composables/navigation'
import { getRecipe, useRecipes } from '@/composables/recipes'
import type { IRecipe } from '@/lib/models'

const props = defineProps<{ id: string }>()
const recipe = getRecipe(props.id)
const { pending } = recipe

const { remove } = useRecipes()
const { exit } = useNavigation()
const onDelete = () => {
  remove(props.id).then(() => exit('/recipes', { consume: true }))
}

const onCook = useAddMeal()
</script>

<template>
  <PageContainer>
    <AutoBreadcrumbs :page="recipe?.title || 'Recipe'" :items="{ Recipes: '/recipes' }" />
    <StatusMessage v-if="pending" kind="loading">Loading recipe...</StatusMessage>
    <StatusMessage v-else-if="!recipe">
      Recipe not found.
      <template #action>
        <Button variant="secondary" as-child>
          <RouterLink :to="{ name: 'recipes-list' }">View recipes</RouterLink>
        </Button>
      </template>
    </StatusMessage>
    <RecipeDetails v-else @delete="onDelete" @cook="onCook" :recipe="recipe as IRecipe" />
  </PageContainer>
</template>
