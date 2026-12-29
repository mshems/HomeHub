<script setup lang="ts">
import { Search, Star, X } from 'lucide-vue-next'
import { computed, ref } from 'vue'

import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import FavoriteButton from '@/components/recipes/FavoriteButton.vue'
import RecipeCard from '@/components/recipes/RecipeCard.vue'
import RecipeGridSkeleton from '@/components/recipes/RecipeGridSkeleton.vue'
import { Button } from '@/components/ui/button'
import { InputWithIcon } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { SortButton } from '@/components/ui/sort-button'
import { useAuth } from '@/composables/auth'
import { useHistoryState } from '@/composables/navigation'
import { getRecipesList } from '@/composables/recipes'
import type { RecipeSortType } from '@/lib/models'
import { filterRecipes, getSearchMatch, getTagsByUse } from '@/lib/recipes'
import { useSettingsStore } from '@/stores/settings'

const { authorized, pending: authPending } = useAuth()
const recipes = getRecipesList()
// The controls on the cards depend on being logged in.
const pending = computed(() => recipes.pending.value || authPending.value)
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
const selectedTags = ref<string[]>([])
useHistoryState('tags', selectedTags)
const onlyFavorites = ref(false)
useHistoryState('favorites', onlyFavorites)

// A selected tag stays listed even if no recipe has it any more, so it can be turned off.
const tags = computed(() => [...new Set([...getTagsByUse(recipes.value), ...selectedTags.value])])
// Wide screens wrap the filters, so only the most used show until asked for. Narrow ones scroll.
const MAX_WIDE_TAGS = 6
const showAllTags = ref(false)
const overflowTags = computed(
  () => new Set(tags.value.slice(MAX_WIDE_TAGS).filter((tag) => !selectedTags.value.includes(tag)))
)
const toggleTag = (tag: string) => {
  selectedTags.value = selectedTags.value.includes(tag)
    ? selectedTags.value.filter((other) => other !== tag)
    : [...selectedTags.value, tag]
}

const filtering = computed(
  () => !!searchTerm.value.trim() || !!selectedTags.value.length || onlyFavorites.value
)
const clearFilters = () => {
  searchTerm.value = ''
  selectedTags.value = []
  onlyFavorites.value = false
}

const filteredRecipes = computed(() =>
  filterRecipes(recipes.value, {
    term: searchTerm.value,
    tags: selectedTags.value,
    favorites: onlyFavorites.value
  })
)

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
      <Skeleton v-if="authPending" class="h-10 w-11 sm:w-20" />
      <AddButton v-else-if="authorized" label="Add recipe" :to="{ name: 'recipe-edit' }" />
    </PageHeader>
    <div class="flex gap-2">
      <!-- Has a clear button of its own, so the one some browsers add is hidden. -->
      <div
        class="relative flex-1 [&_input]:pr-12 [&_input::-webkit-search-cancel-button]:appearance-none"
      >
        <InputWithIcon
          v-model="searchTerm"
          type="search"
          aria-label="Search recipes"
          placeholder="Name, tag, or ingredient..."
          class="bg-card rounded-md border-none shadow-none"
        >
          <Search class="text-muted-foreground" :size="16" />
        </InputWithIcon>
        <Button
          v-if="searchTerm"
          variant="ghost"
          size="iconsm"
          class="text-muted-foreground absolute top-1/2 right-1 -translate-y-1/2"
          aria-label="Clear search"
          @click="searchTerm = ''"
        >
          <X :size="16" />
        </Button>
      </div>

      <SortButton
        :options="sortOptions"
        :current-sort-type="sortType"
        :current-direction="sortDirection"
        aria-label="Sort recipes"
        @sort="setSortOption"
      />
    </div>
    <div v-if="pending" class="flex gap-2 overflow-hidden py-0.5" aria-hidden="true">
      <Skeleton class="h-10 w-28 shrink-0" />
      <Skeleton v-for="tag in 5" :key="tag" class="h-10 w-20 shrink-0" />
    </div>
    <div
      v-else-if="recipes.length"
      role="group"
      aria-label="Filter recipes"
      class="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
    >
      <Button
        :variant="onlyFavorites ? 'accent' : 'default'"
        :class="['shrink-0', !onlyFavorites && 'bg-card text-card-foreground hover:bg-card-focus']"
        :aria-pressed="onlyFavorites"
        @click="onlyFavorites = !onlyFavorites"
      >
        <Star
          :size="16"
          class="mr-2"
          :class="onlyFavorites && 'fill-warning-typography text-warning-typography'"
        />
        Favorites
      </Button>
      <Button
        v-for="tag in tags"
        :key="tag"
        :variant="selectedTags.includes(tag) ? 'accent' : 'default'"
        :class="[
          'shrink-0',
          !selectedTags.includes(tag) && 'bg-card text-card-foreground hover:bg-card-focus',
          !showAllTags && overflowTags.has(tag) && 'sm:hidden'
        ]"
        :aria-pressed="selectedTags.includes(tag)"
        @click="toggleTag(tag)"
      >
        {{ tag }}
      </Button>
      <Button
        v-if="overflowTags.size"
        variant="ghost"
        class="text-muted-foreground hidden shrink-0 sm:inline-flex"
        :aria-expanded="showAllTags"
        @click="showAllTags = !showAllTags"
      >
        {{ showAllTags ? 'Show less' : `+${overflowTags.size} more` }}
      </Button>
    </div>
    <RecipeGridSkeleton v-if="pending" />
    <StatusMessage v-else-if="!sortedRecipes.length">
      {{ filtering ? 'No recipes match' : 'No recipes yet' }}
      <template v-if="filtering" #action>
        <Button variant="secondary" @click="clearFilters">Clear filters</Button>
      </template>
    </StatusMessage>
    <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      <div v-for="recipe in sortedRecipes" :key="recipe.id" class="relative">
        <RouterLink
          :to="{ name: 'recipe-detail', params: { id: recipe.id } }"
          class="focus-visible:ring-ring block h-full rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
        >
          <RecipeCard
            :recipe="recipe"
            :match="getSearchMatch(recipe, searchTerm)"
            :hoverable="true"
          />
        </RouterLink>
        <!-- Beside the link rather than in it, so that it is a control of its own. -->
        <FavoriteButton
          v-if="authorized"
          :recipe="recipe"
          class="bg-card/70 text-card-foreground hover:bg-card/90 absolute top-3 right-3"
        />
      </div>
    </div>
  </PageContainer>
</template>
