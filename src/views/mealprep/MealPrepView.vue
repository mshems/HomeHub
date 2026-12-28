<script setup lang="ts">
import MealPrepDay from '../../components/mealprep/MealPrepDay.vue'
import { useSwipe } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import PeriodNav from '@/components/layout/PeriodNav.vue'
import { Card, CardContent } from '@/components/ui/card'
import { useSwipeNavigation } from '@/composables/swipeNavigation'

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

// Swipe gesture handling
const containerEl = ref<InstanceType<typeof PageContainer>>()
const contentEl = ref<HTMLElement>()
const { animateAndNavigate } = useSwipeNavigation(contentEl)

useSwipe(() => containerEl.value?.$el, {
  onSwipeEnd(e, direction) {
    const currentDate = DateTime.fromISO(props.d)
    if (direction === 'right') {
      // Swipe right - go to previous week
      const previousWeek = currentDate.minus({ weeks: 1 })
      animateAndNavigate('right', () => router.replace({ query: { d: previousWeek.toISODate() } }))
    } else if (direction === 'left') {
      // Swipe left - go to next week
      const nextWeek = currentDate.plus({ weeks: 1 })
      animateAndNavigate('left', () => router.replace({ query: { d: nextWeek.toISODate() } }))
    }
  }
})
</script>
<template>
  <PageContainer ref="containerEl">
    <PageHeader
      title="Meal Prep"
      :subtitle="`${weekStart.toFormat('MMM d')} – ${weekStart.plus({ days: 6 }).toFormat('MMM d')}`"
    >
      <PeriodNav
        :date="weekStart"
        unit="week"
        @change="(date) => router.replace({ query: { d: date.toISODate() } })"
      />
    </PageHeader>
    <div ref="contentEl" class="overflow-hidden">
      <Card>
        <CardContent class="divide-border divide-y px-3 py-1 sm:px-4">
          <template v-for="day in dates" :key="day">
            <MealPrepDay v-if="day" :day="day" />
          </template>
        </CardContent>
      </Card>
    </div>
  </PageContainer>
</template>
