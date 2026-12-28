<script setup lang="ts">
import MealPrepDialog from './MealPrepDialog.vue'
import { Plus } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import MealPrepMeal from '@/components/mealprep/MealPrepMeal.vue'
import { Button } from '@/components/ui/button'
import { useCollection } from '@/composables/collections'
import { useAddMeal } from '@/composables/mealprep'
import { sortMeals } from '@/lib/meals'
import type { IMeal } from '@/lib/models'

const props = defineProps({
  day: {
    type: String,
    required: true
  }
})
const date = DateTime.fromISO(props.day)
const { collection: meals, remove } = useCollection<IMeal>(`data/mealprep/${props.day}/meals`)
const { pending } = meals
const sortedMeals = computed(() => sortMeals(meals.value))
const isToday = date.hasSame(DateTime.now(), 'day')
const addMeal = useAddMeal()
const updateMeal = (id: string, mealData: Omit<IMeal, 'id'>, timestamp: number) => {
  remove(id)
  addMeal(mealData, timestamp)
}
</script>

<template>
  <div class="flex items-start gap-2 py-3 sm:gap-3">
    <h2 class="w-10 shrink-0 text-center">
      <span class="sr-only">{{ date.toFormat('cccc, LLLL d') }}</span>
      <span aria-hidden="true">
        <span class="text-muted-foreground block text-xs">{{ date.toFormat('ccc') }}</span>
        <span
          class="font-title mt-0.5 grid h-9 place-items-center rounded-lg font-semibold"
          :class="isToday && 'bg-primary text-primary-foreground'"
        >
          {{ date.day }}
        </span>
      </span>
    </h2>
    <div class="flex min-h-12 min-w-0 grow flex-col justify-center gap-2 sm:min-h-14">
      <MealPrepDialog
        v-for="meal in sortedMeals"
        :key="meal.id"
        :meal="meal"
        :timestamp="date.toSeconds()"
        @save="(m, timestamp) => updateMeal(meal.id, m, timestamp)"
      >
        <MealPrepMeal
          class="cursor-pointer"
          :meal="meal"
          :removable="true"
          @remove="() => remove(meal.id)"
        />
      </MealPrepDialog>
      <p v-if="!meals.length && !pending" class="text-muted-foreground text-sm">Nothing planned</p>
    </div>
    <MealPrepDialog @save="addMeal" :timestamp="date.toSeconds()">
      <Button
        variant="ghostaccent"
        size="icon"
        class="mt-1 w-9 shrink-0 sm:mt-2 sm:w-10"
        :aria-label="`Plan a meal for ${date.toFormat('cccc')}`"
      >
        <Plus class="size-5" />
      </Button>
    </MealPrepDialog>
  </div>
</template>
