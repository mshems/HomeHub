<script setup lang="ts">
import { Search } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import RecipeCard from '@/components/recipes/RecipeCard.vue'
import { Button } from '@/components/ui/button'
import { InputWithIcon } from '@/components/ui/input'
import { SortButton } from '@/components/ui/sort-button'
import { useAuth } from '@/composables/auth'
import { useHistoryState } from '@/composables/navigation'
import { getRecipesList } from '@/composables/recipes'
import type { RecipeSortType } from '@/lib/models'
import { useSettingsStore } from '@/stores/settings'

const { authorized } = useAuth()
const recipes = getRecipesList()
const { pending } = recipes
const settingsStore = useSettingsStore()

const sortType = computed(() => settingsStore.recipeSort.sortType)
const sortDirection = computed(() => settingsStore.recipeSort.sortDirection)

const sortOptions = [
  {
    value: 'alphabetical' as const,
    label: 'Alphabetical',
    defaultDirection: 'asc' as const,
    directionLabels: {
      asc: 'A-Z',
      desc: 'Z-A'
    }
  },
  {
    value: 'lastUpdated' as const,
    label: 'Last Updated',
    defaultDirection: 'asc' as const,
    directionLabels: {
      asc: 'Recent',
      desc: 'Oldest'
    }
  }
]

const setSortOption = (sortType: RecipeSortType, direction: 'asc' | 'desc') => {
  settingsStore.setRecipeSort(sortType, direction)
}

const searchTerm = ref('')
useHistoryState('search', searchTerm)

const filteredRecipes = computed(() => {
  if (!searchTerm.value) {
    return recipes.value
  }
  const term = searchTerm.value.toLowerCase()
  return recipes.value.filter((recipe) => {
    return (
      recipe.title.toLowerCase().includes(term) ||
      (recipe.tags && recipe.tags.some((tag) => tag.toLowerCase().includes(term)))
    )
  })
})

const sortedRecipes = computed(() => {
  const sorted = [...filteredRecipes.value].sort((a, b) => {
    let result = 0

    if (sortType.value === 'alphabetical') {
      result = a.title.localeCompare(b.title)
    } else if (sortType.value === 'lastUpdated') {
      result = b.lastUpdated - a.lastUpdated // Natural desc (newest first)
    }

    // Apply direction - for lastUpdated, asc means "Recent" (newest first) so we keep natural order
    if (sortType.value === 'lastUpdated') {
      return sortDirection.value === 'asc' ? result : -result
    } else {
      return sortDirection.value === 'asc' ? result : -result
    }
  })

  return sorted
})
</script>
<template>
  <PageContainer wide>
    <PageHeader title="Recipes">
      <AddButton v-if="authorized" label="Add recipe" :to="{ name: 'recipe-edit' }" />
    </PageHeader>
    <div class="flex gap-2">
      <div class="flex-1">
        <InputWithIcon
          v-model="searchTerm"
          type="search"
          aria-label="Search recipes"
          placeholder="Search by name or tag..."
          class="bg-card rounded-md border-none shadow-none"
        >
          <Search class="text-muted-foreground" :size="16" />
        </InputWithIcon>
      </div>

      <SortButton
        :options="sortOptions"
        :current-sort-type="sortType"
        :current-direction="sortDirection"
        aria-label="Sort recipes"
        @sort="setSortOption"
      />
    </div>
    <StatusMessage v-if="pending" kind="loading">Loading recipes...</StatusMessage>
    <StatusMessage v-else-if="!sortedRecipes.length">
      {{ searchTerm ? `No recipes match “${searchTerm}”` : 'No recipes yet' }}
      <template v-if="searchTerm" #action>
        <Button variant="secondary" @click="searchTerm = ''">Clear search</Button>
      </template>
    </StatusMessage>
    <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      <RouterLink
        v-for="recipe in sortedRecipes"
        :key="recipe.id"
        :to="{ name: 'recipe-detail', params: { id: recipe.id } }"
        class="focus-visible:ring-ring rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
      >
        <RecipeCard :recipe="recipe" :hoverable="true" />
      </RouterLink>
    </div>
  </PageContainer>
</template>
