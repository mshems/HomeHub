<script setup lang="ts">
import MealPrepDialog from './MealPrepDialog.vue'
import { Plus } from 'lucide-vue-next'
import { DateTime } from 'luxon'

import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import MealPrepMeal from '@/components/mealprep/MealPrepMeal.vue'
import MealPrepMealSkeleton from '@/components/mealprep/MealPrepMealSkeleton.vue'
import { Button } from '@/components/ui/button'
import { useCollection } from '@/composables/collections'
import { useAddMeal } from '@/composables/mealprep'
import type { IMeal } from '@/lib/models'

const props = defineProps({
  day: {
    type: String,
    required: true
  }
})
const date = DateTime.fromISO(props.day)
const { collection: meals, remove } = useCollection(`data/mealprep/${props.day}/meals`)
const { pending } = meals
const addMeal = useAddMeal()
const updateMeal = (id: string, mealData: Omit<IMeal, 'id'>, timestamp: number) => {
  remove(id)
  addMeal(mealData, timestamp)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center justify-between">
      <h2 class="font-title font-medium">
        <div>{{ date.toFormat('cccc') }}</div>
        <div class="text-muted-foreground text-sm">
          {{ date.toFormat('MMM d') }}
        </div>
      </h2>
      <MealPrepDialog @save="addMeal" :timestamp="date.toSeconds()">
        <Button
          variant="accent"
          size="iconsm"
          :aria-label="`Plan a meal for ${date.toFormat('cccc')}`"
        >
          <Plus />
        </Button>
      </MealPrepDialog>
    </div>
    <LoadingRegion v-if="pending" label="Loading meals...">
      <MealPrepMealSkeleton />
    </LoadingRegion>
    <div v-else class="flex flex-wrap gap-3">
      <template v-for="meal in meals" :key="meal.id">
        <MealPrepDialog
          :meal="meal as IMeal"
          :timestamp="date.toSeconds()"
          @save="(m, timestamp) => updateMeal(meal.id, m, timestamp)"
        >
          <MealPrepMeal :meal="meal as IMeal" :removable="true" @remove="() => remove(meal.id)" />
        </MealPrepDialog>
      </template>
    </div>
  </div>
</template>
