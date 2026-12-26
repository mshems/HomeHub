<script setup lang="ts">
import { useSwipe } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import MonthlySpendingBar from '@/components/charts/MonthlySpendingBar.vue'
import FinanceTabs from '@/components/finance/FinanceTabs.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import MetricsPanel from '@/components/finance/metrics/MetricsPanel.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useDateProps } from '@/composables/dateProps'
import { useFilters } from '@/composables/filters'
import { useSwipeNavigation } from '@/composables/swipeNavigation'
import { getTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'
import { useSettingsStore } from '@/stores/settings'

const router = useRouter()
const settings = useSettingsStore()
const windowSize = computed({
  get: () => String(settings.metrics.windowSize),
  set: (v: string) => settings.setMetricsWindow(Number(v))
})
const props = defineProps({
  m: {
    type: [Number],
    default: DateTime.local().month
  },
  y: {
    type: [Number],
    default: DateTime.local().year
  }
})

const { month, year, date } = useDateProps(props)
const windowSizeOptions = [
  { label: '6 months', value: '6' },
  { label: '12 months', value: '12' },
  { label: '18 months', value: '18' },
  { label: '24 months', value: '24' },
  { label: '36 months', value: '36' }
]
const { data: transactions } = getTransactionsInWindow(
  computed(() => date.value.startOf('month')),
  computed(() => date.value.endOf('month'))
)
const { transactions: tx } = useFilteredTransactions(
  transactions,
  useFilters({
    byMonth: { month, year }
  }).filters
)
// Swipe gesture handling
const containerEl = ref<InstanceType<typeof PageContainer>>()
const contentEl = ref<HTMLElement>()
const { animateAndNavigate } = useSwipeNavigation(contentEl)

useSwipe(() => containerEl.value?.$el, {
  onSwipeEnd(e, direction) {
    if (direction === 'right') {
      // Swipe right - go to previous month
      const previousMonth = date.value.minus({ months: 1 })
      animateAndNavigate('right', () => {
        router.replace({ query: { m: previousMonth.month, y: previousMonth.year } })
      })
    } else if (direction === 'left') {
      // Swipe left - go to next month
      const nextMonth = date.value.plus({ months: 1 })
      animateAndNavigate('left', () => {
        router.replace({ query: { m: nextMonth.month, y: nextMonth.year } })
      })
    }
  }
})
</script>

<template>
  <PageContainer ref="containerEl">
    <FinanceTabs>
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceTabs>
    <MonthHeader
      :date="date"
      @onChange="(date) => router.replace({ query: { m: date.month, y: date.year } })"
    />

    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <MonthlySpendingBar :transactions="tx" :month="date" />

      <Card>
        <CardHeader class="flex flex-row items-center justify-between pb-2">
          <CardTitle>Trends</CardTitle>
          <Select v-model="windowSize">
            <SelectTrigger class="w-auto" aria-label="Trend window">
              <SelectValue placeholder="Window" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="opt in windowSizeOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent class="space-y-3 pt-3">
          <MetricsPanel :m="month" :y="year" :window-size="Number(windowSize)" />
        </CardContent>
      </Card>
    </div>
  </PageContainer>
</template>
