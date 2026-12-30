<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import MealPrepDay from '@/components/mealprep/MealPrepDay.vue'
import PeriodNav from '@/components/mealprep/PeriodNav.vue'
import { usePeriodSwipe } from '@/composables/swipeNavigation'

const router = useRouter()
const props = defineProps({
  d: {
    type: String,
    required: true
  }
})

const weekStart = computed(() => DateTime.fromISO(props.d))
const dates = computed(() => {
  const startDate = weekStart.value
  let date = startDate
  const dates = []
  while (date < startDate.plus({ weeks: 1 })) {
    dates.push(date.toISODate())
    date = date.plus({ days: 1 })
  }
  return dates
})

const show = (date: DateTime) => router.replace({ query: { d: date.toISODate() } })
const { containerEl, contentEl } = usePeriodSwipe((step) =>
  show(weekStart.value.plus({ weeks: step }))
)
</script>
<template>
  <PageContainer ref="containerEl">
    <PageHeader
      title="Meal Prep"
      :subtitle="`${weekStart.toFormat('MMM d')} – ${weekStart.plus({ days: 6 }).toFormat('MMM d')}`"
    >
      <PeriodNav :date="weekStart" unit="week" @change="show" />
    </PageHeader>
    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <template v-for="day in dates" :key="day ?? undefined">
        <MealPrepDay v-if="day" :day="day" />
      </template>
    </div>
  </PageContainer>
</template>
