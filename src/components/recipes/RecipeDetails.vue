<script setup lang="ts">
import MealPrepDialog from '../mealprep/MealPrepDialog.vue'
import FavoriteButton from './FavoriteButton.vue'
import RecipeNotes from './RecipeNotes.vue'
import RecipeTags from './RecipeTags.vue'
import RecipeTextEditor from './editor/RecipeTextEditor.vue'
import { useTimeAgo } from '@vueuse/core'
import {
  Calendar,
  CalendarPlus,
  Check,
  ChefHat,
  Ellipsis,
  ExternalLink,
  Pencil,
  Trash2
} from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import DeleteDialog from '@/components/ui/dialog/DeleteDialog.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/composables/auth'
import { usePlannedDates } from '@/composables/mealprep'
import type { IMeal, IRecipe } from '@/lib/models'
import { getRecipeLines, splitRecipeBody } from '@/lib/recipes'

const props = defineProps<{ recipe: IRecipe; planned?: string; planError?: string }>()
const emit = defineEmits(['plan', 'undoPlan', 'delete'])

// Side by side only when the text says which part is which; otherwise shown as written.
const sections = computed(() => splitRecipeBody(props.recipe.body))
const hasBody = computed(() => getRecipeLines(props.recipe.body).length > 0)
const now = DateTime.now().toSeconds()
const updatedAgo = useTimeAgo(() => props.recipe.lastUpdated * 1000)

const { authorized } = useAuth()

const confirmingDelete = ref(false)

const plannedDates = usePlannedDates(props.recipe.id, authorized)
const plannedLabel = computed(() => {
  const { next, last } = plannedDates.value
  const today = DateTime.now().startOf('day')
  if (next) {
    const date = DateTime.fromISO(next)
    return `Planned for ${date.hasSame(today, 'day') ? 'today' : date.toFormat('ccc, MMM d')}`
  }
  return last ? `Last planned ${DateTime.fromISO(last).toRelativeCalendar({ base: today })}` : ''
})
</script>

<template>
  <Card class="overflow-hidden md:flex">
    <img
      v-if="recipe.image"
      :src="recipe.image"
      alt=""
      class="bg-muted h-64 w-full object-cover md:h-auto md:min-h-80 md:w-1/2"
    />
    <div class="flex min-w-0 flex-1 flex-col gap-4 p-5 sm:p-6">
      <div class="flex items-start gap-2">
        <h1 class="font-title min-w-0 flex-1 pt-1 text-3xl leading-tight font-bold break-words">
          {{ recipe.title }}
        </h1>
        <div v-if="authorized" class="-mr-2 flex shrink-0">
          <FavoriteButton :recipe="recipe" />
          <!-- Not modal, or its lock on the page would outlive the dialog that Delete opens. -->
          <DropdownMenu :modal="false">
            <DropdownMenuTrigger as-child>
              <Button variant="ghost" size="icon" aria-label="More actions">
                <Ellipsis :size="20" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="w-44">
              <DropdownMenuItem
                class="text-destructive-typography"
                @select="confirmingDelete = true"
              >
                <Trash2 :size="16" class="mr-2" /> Delete recipe
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <RecipeTags :recipe="recipe" />

      <div v-if="plannedLabel" class="text-muted-foreground flex items-center gap-1.5 text-sm">
        <Calendar :size="16" /> {{ plannedLabel }}
      </div>

      <div class="flex flex-wrap gap-2">
        <Button v-if="hasBody" variant="highlight" as-child>
          <RouterLink :to="{ name: 'recipe-cook', params: { id: recipe.id } }">
            <ChefHat :size="20" class="mr-2" /> Cook
          </RouterLink>
        </Button>
        <MealPrepDialog
          v-if="authorized"
          :meal="
            {
              meal: 'dinner',
              label: recipe.title,
              recipe: { id: recipe.id, title: recipe.title }
            } as IMeal
          "
          :timestamp="now"
          @save="(meal, timestamp) => emit('plan', meal, timestamp)"
        >
          <Button variant="accent"
            ><CalendarPlus :size="20" class="mr-2" /> Add to meal plan</Button
          >
        </MealPrepDialog>
        <Button v-if="authorized" variant="warning" as-child>
          <RouterLink :to="{ name: 'recipe-edit', query: { id: recipe.id } }">
            <Pencil :size="20" class="mr-2" /> Edit
          </RouterLink>
        </Button>
        <Button v-if="recipe.link" variant="secondary" as-child>
          <a :href="recipe.link" target="_blank" rel="noopener noreferrer">
            <ExternalLink :size="20" class="mr-2" /> View source
          </a>
        </Button>
      </div>

      <div
        v-if="planned"
        role="status"
        class="bg-positive text-positive-foreground flex items-center gap-2 rounded-md py-1 pr-1 pl-3 text-sm"
      >
        <Check :size="18" class="shrink-0" />
        <span class="flex-1">{{ planned }}</span>
        <Button
          variant="link"
          size="sm"
          class="text-positive-foreground underline"
          @click="emit('undoPlan')"
        >
          Undo
        </Button>
      </div>
      <p v-if="planError" role="alert" class="text-negative-typography text-sm">{{ planError }}</p>
    </div>
  </Card>

  <template v-if="sections">
    <Card v-if="getRecipeLines(sections.intro).length" class="p-2 sm:p-3">
      <RecipeTextEditor :model-value="sections.intro" readonly />
    </Card>
    <div class="grid items-start gap-4 md:grid-cols-[2fr_3fr]">
      <Card class="min-w-0 p-2 sm:p-3">
        <RecipeTextEditor :model-value="sections.ingredients" readonly />
      </Card>
      <Card class="min-w-0 p-2 sm:p-3">
        <RecipeTextEditor :model-value="sections.steps" readonly />
      </Card>
    </div>
    <Card class="p-2 sm:p-3">
      <RecipeNotes :recipe="recipe" />
      <p class="text-muted-foreground pt-2 text-center text-sm sm:pt-3">
        Last updated {{ updatedAgo }}
      </p>
    </Card>
  </template>
  <Card v-else class="p-2 sm:p-3">
    <RecipeTextEditor v-if="hasBody" :model-value="recipe.body" readonly />
    <RecipeNotes :recipe="recipe" />
    <p class="text-muted-foreground pt-2 text-center text-sm sm:pt-3">
      Last updated {{ updatedAgo }}
    </p>
  </Card>

  <DeleteDialog
    v-model:open="confirmingDelete"
    hide-trigger
    title="Delete Recipe"
    message="Are you sure you want to delete this recipe? This cannot be undone."
    @delete="emit('delete')"
  />
</template>
