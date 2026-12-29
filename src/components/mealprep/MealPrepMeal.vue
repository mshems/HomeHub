<script setup lang="ts">
import { Button } from '../ui/button'
import { X, Link, ChefHat } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import MealIcon from '@/components/ui/icon/MealIcon.vue'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinkedRecipe } from '@/composables/recipes'
import type { IMeal } from '@/lib/models'

const emit = defineEmits(['remove'])
const props = defineProps<{ meal: IMeal; removable?: Boolean; overview?: Boolean }>()
// A getter, as editing the meal can change its recipe.
const recipe = useLinkedRecipe(() => props.meal.recipe?.id)
const { pending: recipePending } = recipe
</script>

<template>
  <Card :hoverable="true" class="relative w-full sm:w-64">
    <!-- In the dashboard overview the whole card links to the recipe or source. -->
    <template v-if="overview">
      <RouterLink
        v-if="meal.recipe"
        :to="{ name: 'recipe-detail', params: { id: meal.recipe.id } }"
        class="focus-visible:ring-ring absolute inset-0 z-20 rounded-lg focus-visible:ring-2"
        :aria-label="meal.recipe.title"
      />
      <a
        v-else-if="meal.link"
        :href="meal.link"
        target="_blank"
        rel="noopener"
        class="focus-visible:ring-ring absolute inset-0 z-20 rounded-lg focus-visible:ring-2"
        :aria-label="`Open ${meal.label}`"
      />
    </template>

    <Button
      v-if="props.removable && !overview"
      variant="secondary"
      class="absolute top-3 right-3 h-6 w-6 p-0"
      aria-label="Remove meal"
      @click.stop="() => emit('remove')"
    >
      <X />
    </Button>

    <Link
      v-if="!recipe && !recipePending && meal.link && overview"
      class="text-primary absolute top-3 right-3 h-5 w-5 p-0"
    />

    <Badge class="dark absolute top-3 left-3 z-10 flex w-fit items-center text-xs capitalize">
      <MealIcon :meal="meal.meal" class="mr-2" :size="16" />
      {{ meal.meal }}
    </Badge>

    <Skeleton v-if="recipePending" class="h-24 rounded-t-md rounded-b-none" />
    <template v-else-if="recipe && recipe.image">
      <img :src="recipe.image" class="bg-secondary h-24 w-full rounded-t-md object-cover" />
    </template>
    <template v-else>
      <div class="bg-secondary h-24 rounded-t-md">
        <MealIcon :meal="meal.meal" class="text-muted-foreground h-full w-full p-4" />
      </div>
    </template>

    <CardHeader class="px-3 py-3">
      <CardTitle class="truncate text-base leading-normal">
        {{ recipe ? recipe.title : meal.label }}
      </CardTitle>
    </CardHeader>
    <CardContent class="space-y-3 px-3 pb-5">
      <Button v-if="(recipe || recipePending) && !overview" size="sm" variant="accent" as-child>
        <RouterLink :to="{ name: 'recipe-detail', params: { id: meal.recipe!.id } }" @click.stop>
          <ChefHat class="mr-2" :size="18" />
          View Recipe
        </RouterLink>
      </Button>
      <Button
        v-if="!recipe && !recipePending && meal.link && !overview"
        size="sm"
        variant="accent"
        :as="'a'"
        :href="meal.link"
        target="_blank"
        @click.stop
      >
        <Link class="mr-2" :size="18" />
        View Link
      </Button>
      <div v-if="meal.notes" class="text-muted-foreground text-sm">
        {{ meal.notes }}
      </div>
    </CardContent>
  </Card>
</template>
