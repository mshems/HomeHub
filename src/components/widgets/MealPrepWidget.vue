<script setup lang="ts">
import MealPrepMeal from '../mealprep/MealPrepMeal.vue'
import { ChefHat } from 'lucide-vue-next'
import { DateTime } from 'luxon'

import AddButton from '@/components/layout/AddButton.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import WidgetCard from '@/components/layout/WidgetCard.vue'
import MealPrepDialog from '@/components/mealprep/MealPrepDialog.vue'
import MealPrepMealSkeleton from '@/components/mealprep/MealPrepMealSkeleton.vue'
import { SkeletonText } from '@/components/ui/skeleton'
import { useCollection } from '@/composables/collections'
import { useAddMeal } from '@/composables/mealprep'
import type { IMeal } from '@/lib/models'

const today = DateTime.local()
const { collection: meals } = useCollection<IMeal>(`data/mealprep/${today.toISODate()}/meals`)
const { pending } = meals
const addMeal = useAddMeal()
</script>

<template>
  <WidgetCard title="Meal Prep" :to="{ name: 'meal-prep' }">
    <template #action>
      <MealPrepDialog @save="addMeal" :timestamp="today.toSeconds()">
        <AddButton label="Plan a meal" />
      </MealPrepDialog>
    </template>
    <LoadingRegion v-if="pending" label="Loading today's meals..." class="flex flex-col gap-3">
      <div><SkeletonText class="w-28" /></div>
      <MealPrepMealSkeleton overview class="bg-muted sm:w-full" />
    </LoadingRegion>
    <h3 v-else-if="meals.length" class="font-title font-medium">Today's Meals</h3>
    <StatusMessage v-else :icon="ChefHat" :icon-color="'text-muted-foreground'">
      Nothing planned today
    </StatusMessage>
    <div v-if="meals.length" class="flex flex-wrap gap-3">
      <template v-for="meal in meals" :key="meal.id">
        <MealPrepMeal
          class="bg-muted hover:bg-card-focus sm:w-full"
          :meal="meal"
          :overview="true"
        />
      </template>
    </div>
  </WidgetCard>
</template>
