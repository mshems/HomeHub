<script setup lang="ts">
import MealPrepDialog from './MealPrepDialog.vue'
import { Plus } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { ref } from 'vue'

import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import MealPrepMeal from '@/components/mealprep/MealPrepMeal.vue'
import MealPrepMealSkeleton from '@/components/mealprep/MealPrepMealSkeleton.vue'
import { Button } from '@/components/ui/button'
import { useCollection } from '@/composables/collections'
import { useAddMeal, useUpdateMeal } from '@/composables/mealprep'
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
const updateMeal = useUpdateMeal()

const error = ref('')
const attempt = async (change: Promise<unknown>, message: string) => {
  error.value = ''
  try {
    await change
  } catch {
    error.value = message
  }
}
const onAdd = (meal: Omit<IMeal, 'id'>, timestamp: number) =>
  attempt(addMeal(meal, timestamp), 'Unable to add the meal')
const onUpdate = (id: string, meal: Omit<IMeal, 'id'>, timestamp: number) =>
  attempt(updateMeal(props.day, id, meal, timestamp), 'Unable to save the meal')
const onRemove = (id: string) => attempt(remove(id), 'Unable to remove the meal')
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
      <MealPrepDialog @save="onAdd" :timestamp="date.toSeconds()">
        <Button
          variant="accent"
          size="iconsm"
          :aria-label="`Plan a meal for ${date.toFormat('cccc')}`"
        >
          <Plus />
        </Button>
      </MealPrepDialog>
    </div>
    <p v-if="error" role="alert" class="text-negative-typography text-sm">{{ error }}</p>
    <LoadingRegion v-if="pending" label="Loading meals...">
      <MealPrepMealSkeleton />
    </LoadingRegion>
    <div v-else class="flex flex-wrap gap-3">
      <template v-for="meal in meals" :key="meal.id">
        <MealPrepDialog
          :meal="meal as IMeal"
          :timestamp="date.toSeconds()"
          @save="(m, timestamp) => onUpdate(meal.id, m, timestamp)"
        >
          <MealPrepMeal :meal="meal as IMeal" :removable="true" @remove="() => onRemove(meal.id)" />
        </MealPrepDialog>
      </template>
    </div>
  </div>
</template>
