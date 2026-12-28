<script setup lang="ts">
import RecipeMiniCard from '../recipes/RecipeMiniCard.vue'
import WidgetCard from './WidgetCard.vue'
import { computed } from 'vue'

import AddButton from '@/components/layout/AddButton.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { getRecipesList } from '@/composables/recipes'

const recipes = getRecipesList()
const { pending } = recipes

const featuredRecipe = computed(() => {
  if (!recipes.value || recipes.value.length === 0) return null

  // Use current date as seed for consistent daily selection
  const today = new Date()
  const dateString = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`

  // Simple hash function to convert date string to number
  let hash = 0
  for (let i = 0; i < dateString.length; i++) {
    const char = dateString.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32-bit integer
  }

  // Use absolute value and modulo to get index
  const randomIndex = Math.abs(hash) % recipes.value.length
  return recipes.value[randomIndex]
})
</script>

<template>
  <WidgetCard title="Recipes" :to="{ name: 'recipes-list' }">
    <template #action>
      <AddButton quiet label="Add recipe" :to="{ name: 'recipe-edit' }" />
    </template>
    <template v-if="featuredRecipe">
      <h3 class="font-title font-medium">Recipe of the Day</h3>
      <RouterLink
        :to="{ name: 'recipe-detail', params: { id: featuredRecipe.id } }"
        class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
      >
        <RecipeMiniCard :recipe="featuredRecipe" :hoverable="true" />
      </RouterLink>
    </template>
    <StatusMessage v-else-if="pending" kind="loading">Loading recipes...</StatusMessage>
    <StatusMessage v-else>No recipes yet</StatusMessage>
  </WidgetCard>
</template>
