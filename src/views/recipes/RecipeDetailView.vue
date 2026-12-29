<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import RecipeDetails from '@/components/recipes/RecipeDetails.vue'
import RecipeDetailsSkeleton from '@/components/recipes/RecipeDetailsSkeleton.vue'
import AutoBreadcrumbs from '@/components/ui/breadcrumb/AutoBreadcrumbs.vue'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/composables/auth'
import { useAddMeal } from '@/composables/mealprep'
import { useNavigation } from '@/composables/navigation'
import { useRecipe, useRecipes } from '@/composables/recipes'
import { useRtdb } from '@/composables/rtdb'
import type { IMeal, IRecipe } from '@/lib/models'

const props = defineProps<{ id: string }>()
const recipe = useRecipe(props.id)
const { pending: authPending } = useAuth()
// The recipe's controls depend on being logged in.
const pending = computed(() => recipe.pending.value || authPending.value)

const { remove } = useRecipes()
const { remove: removeMeal } = useRtdb()
const { exit } = useNavigation()
const onDelete = () => {
  remove(props.id).then(() => exit('/recipes', { consume: true }))
}

const addMeal = useAddMeal()
const planned = ref<{ message: string; undo: () => void }>()
const planError = ref('')
const onPlan = async (meal: IMeal, timestamp: number) => {
  planned.value = undefined
  planError.value = ''
  try {
    const added = await addMeal(meal, timestamp)
    const day = DateTime.fromSeconds(timestamp).toFormat('cccc, MMM d')
    planned.value = {
      message: `Added to ${day}`,
      undo: async () => {
        try {
          await removeMeal(added)
          planned.value = undefined
        } catch {
          planError.value = 'Unable to undo. Remove it from the meal plan instead.'
        }
      }
    }
  } catch (reason) {
    planError.value = reason instanceof Error ? reason.message : 'Unable to add to the meal plan'
  }
}
</script>

<template>
  <PageContainer>
    <AutoBreadcrumbs :page="recipe?.title || 'Recipe'" :items="{ Recipes: '/recipes' }" />
    <RecipeDetailsSkeleton v-if="pending" />
    <StatusMessage v-else-if="!recipe">
      Recipe not found.
      <template #action>
        <Button variant="secondary" as-child>
          <RouterLink :to="{ name: 'recipes-list' }">View recipes</RouterLink>
        </Button>
      </template>
    </StatusMessage>
    <RecipeDetails
      v-else
      :recipe="recipe as IRecipe"
      :planned="planned?.message"
      :plan-error="planError"
      @delete="onDelete"
      @plan="onPlan"
      @undo-plan="planned?.undo()"
    />
  </PageContainer>
</template>
