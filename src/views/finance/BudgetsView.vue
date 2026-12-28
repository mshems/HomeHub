<script setup lang="ts">
import { useSwipe } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import NeedsWantsSavedBar from '@/components/charts/NeedsWantsSavedBar.vue'
import SparklineChart from '@/components/charts/SparklineChart.vue'
import BudgetPace from '@/components/finance/BudgetPace.vue'
import BudgetProgress from '@/components/finance/BudgetProgress.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { getCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useSwipeNavigation } from '@/composables/swipeNavigation'
import { getTransactionsInWindow } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import { getAllocatedBudget, getBudgetSummary, getSpendingHistory } from '@/lib/budgets'
import { categoryColors } from '@/lib/icons'
import { useSettingsStore } from '@/stores/settings'

const router = useRouter()
const props = defineProps<{ m: number; y: number }>()

const { date } = useDateProps(props)

const settings = useSettingsStore()
// The same range as the Trends page.
const months = computed(() => settings.metrics.windowSize)

const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  computed(() => date.value.startOf('month').minus({ months: months.value - 1 })),
  computed(() => date.value.endOf('month'))
)
// Standalone transactions arrive unfiltered, for every month.
const monthTx = computed(() =>
  transactions.value.filter(({ timestamp }) =>
    DateTime.fromSeconds(timestamp).hasSame(date.value, 'month')
  )
)

const { records, budgets, total: monthlyBudget, pending: budgetsPending } = useCategoryBudgets()
const categories = getCategoriesList()
const overAllocated = computed(() => getAllocatedBudget(records.value) - monthlyBudget.value)
const pending = computed(
  () => transactionsPending.value || categories.pending.value || budgetsPending.value
)

const summary = computed(() => getBudgetSummary(monthTx.value, budgets.value))
const history = computed(() => getSpendingHistory(transactions.value, date.value, months.value))
// This month's income is still coming in, so it is measured against earlier months' average.
const income = computed(() => {
  const totals = history.value.get('income') ?? []
  const own = totals[totals.length - 1] ?? 0
  const earlier = totals.slice(0, -1).filter((total) => total > 0)
  const averaged = date.value.endOf('month') >= DateTime.now() && earlier.length > 0
  const amount = averaged ? earlier.reduce((sum, total) => sum + total, 0) / earlier.length : own
  return { amount, averaged }
})
// Budgets closest to (or furthest over) their limit first, then the rest by amount spent.
const categoryRows = computed(() => {
  const budgeted = new Map(summary.value.categories.map((item) => [item.id, item]))
  const ids = new Set([...categories.value.map(({ id }) => id), ...budgeted.keys()])
  ids.delete('income')
  return [...ids]
    .map((id) => {
      const trend = history.value.get(id) ?? new Array<number>(months.value).fill(0)
      const item = budgeted.get(id)
      return {
        id,
        label: categories.value.find((category) => category.id === id)?.name ?? item?.name ?? id,
        spent: trend[trend.length - 1],
        budget: item?.budget,
        average: trend.reduce((sum, total) => sum + total, 0) / trend.length,
        trend
      }
    })
    .sort((a, b) => {
      const used = ({ spent, budget }: typeof a) =>
        budget === undefined ? -1 : spent / (budget || 1)
      return used(b) - used(a) || b.spent - a.spent || a.label.localeCompare(b.label)
    })
})

const show = (value: DateTime) => router.replace({ query: { m: value.month, y: value.year } })

const containerEl = ref<InstanceType<typeof PageContainer>>()
const contentEl = ref<HTMLElement>()
const { animateAndNavigate } = useSwipeNavigation(contentEl)

useSwipe(() => containerEl.value?.$el, {
  onSwipeEnd(e, direction) {
    if (direction === 'right') {
      animateAndNavigate('right', () => show(date.value.minus({ months: 1 })))
    } else if (direction === 'left') {
      animateAndNavigate('left', () => show(date.value.plus({ months: 1 })))
    }
  }
})
</script>

<template>
  <PageContainer ref="containerEl">
    <FinanceHeader title="Budget">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceHeader>
    <MonthHeader :date="date" @onChange="show" />
    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <StatusMessage v-if="pending" kind="loading">Loading budgets...</StatusMessage>
      <template v-else>
        <WidgetCard
          title="Transactions"
          :to="{ name: 'transactions-list', query: { m: date.month, y: date.year } }"
        >
          <BudgetPace :transactions="monthTx" :budget="monthlyBudget" :month="date" />
        </WidgetCard>

        <NeedsWantsSavedBar
          :transactions="monthTx"
          :categories="categories"
          :income="income.amount"
          :averaged="income.averaged"
        />

        <Card>
          <CardHeader class="pb-4">
            <CardTitle>Categories</CardTitle>
          </CardHeader>
          <CardContent class="flex flex-col gap-2 p-2 pt-0">
            <p
              v-if="overAllocated >= 0.005"
              class="text-negative-typography px-3 font-serif text-sm"
            >
              Category budgets are {{ formatBalance(overAllocated, true, 0) }} over the
              {{ formatBalance(monthlyBudget, true, 0) }} spending budget.
            </p>
            <StatusMessage v-if="!categoryRows.length">No categories yet</StatusMessage>
            <RouterLink
              v-for="item in categoryRows"
              :key="item.id"
              :to="{
                name: 'category-detail',
                params: { id: item.id },
                query: { m: date.month, y: date.year }
              }"
              class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
            >
              <Card :hoverable="true">
                <CardContent class="p-3">
                  <BudgetProgress
                    :label="item.label"
                    :spent="item.spent"
                    :budget="item.budget"
                    :average="item.average"
                  >
                    <template #icon>
                      <CategoryIcon :category="item.id" class="size-6 shrink-0 sm:size-7" />
                    </template>
                    <template #chart>
                      <SparklineChart
                        class="shrink-0"
                        :class="categoryColors[item.id]"
                        :data="item.trend"
                        :width="64"
                        :height="32"
                        :use-gradient="false"
                        :show-average="true"
                        role="img"
                        :aria-label="`${item.label} spending over ${months} months`"
                      />
                    </template>
                  </BudgetProgress>
                </CardContent>
              </Card>
            </RouterLink>
          </CardContent>
        </Card>
      </template>
    </div>
  </PageContainer>
</template>
