<script setup lang="ts">
import MealPrepMeal from '../mealprep/MealPrepMeal.vue'
import WidgetCard from './WidgetCard.vue'
import { ChefHat } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import AddButton from '@/components/layout/AddButton.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import MealPrepDialog from '@/components/mealprep/MealPrepDialog.vue'
import { useCollection } from '@/composables/collections'
import { useAddMeal } from '@/composables/mealprep'
import { sortMeals } from '@/lib/meals'
import type { IMeal } from '@/lib/models'

const today = DateTime.local()
const { collection: meals } = useCollection<IMeal>(`data/mealprep/${today.toISODate()}/meals`)
const sortedMeals = computed(() => sortMeals(meals.value))
const addMeal = useAddMeal()
</script>

<template>
  <WidgetCard title="Meal Prep" :to="{ name: 'meal-prep' }">
    <template #action>
      <MealPrepDialog @save="addMeal" :timestamp="today.toSeconds()">
        <AddButton quiet label="Plan a meal" />
      </MealPrepDialog>
    </template>
    <h3 v-if="meals.length" class="font-title font-medium">Today's Meals</h3>
    <StatusMessage v-else :icon="ChefHat" :icon-color="'text-muted-foreground'">
      Nothing planned today
    </StatusMessage>
    <div class="flex flex-col gap-3">
      <MealPrepMeal v-for="meal in sortedMeals" :key="meal.id" :meal="meal" :overview="true" />
    </div>
  </WidgetCard>
</template>
