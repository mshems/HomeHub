<script setup lang="ts">
import { useSwipe } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import BudgetProgress from '@/components/finance/BudgetProgress.vue'
import FinanceTabs from '@/components/finance/FinanceTabs.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { getBudgetsList, useMonthlyBudget } from '@/composables/budgets'
import { getCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useSwipeNavigation } from '@/composables/swipeNavigation'
import { getTransactionsInWindow } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import { getBudgetSummary } from '@/lib/budgets'

const router = useRouter()
const props = defineProps<{ m: number; y: number }>()

const { date } = useDateProps(props)

const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  computed(() => date.value.startOf('month')),
  computed(() => date.value.endOf('month'))
)
// Standalone transactions arrive unfiltered, for every month.
const monthTx = computed(() =>
  transactions.value.filter(({ timestamp }) =>
    DateTime.fromSeconds(timestamp).hasSame(date.value, 'month')
  )
)

const budgets = getBudgetsList()
const categories = getCategoriesList()
const { amount: monthlyBudget, pending: monthlyPending } = useMonthlyBudget()
const pending = computed(
  () =>
    transactionsPending.value ||
    budgets.pending.value ||
    categories.pending.value ||
    monthlyPending.value
)

const summary = computed(() => getBudgetSummary(monthTx.value, budgets.value))
// Closest to (or furthest over) its limit first.
const categoryBudgets = computed(() =>
  summary.value.categories
    .map((item) => ({
      ...item,
      label: categories.value.find(({ id }) => id === item.id)?.name ?? item.name ?? item.id
    }))
    .sort((a, b) => b.spent / (b.budget || 1) - a.spent / (a.budget || 1))
)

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
    <MonthHeader :date="date" @onChange="show" />
    <FinanceTabs />
    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <StatusMessage v-if="pending" kind="loading">Loading budgets...</StatusMessage>
      <template v-else>
        <Card>
          <CardContent class="p-6">
            <BudgetProgress label="Spending" :spent="summary.spent" :budget="monthlyBudget" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="pb-4">
            <CardTitle>Categories</CardTitle>
          </CardHeader>
          <CardContent class="flex flex-col gap-4">
            <StatusMessage v-if="!categoryBudgets.length">No category budgets yet</StatusMessage>
            <template v-else>
              <ul class="flex flex-col gap-4">
                <li v-for="item in categoryBudgets" :key="item.id">
                  <BudgetProgress :label="item.label" :spent="item.spent" :budget="item.budget">
                    <template #icon>
                      <CategoryIcon :category="item.id" class="size-6 shrink-0" />
                    </template>
                  </BudgetProgress>
                </li>
              </ul>
              <p v-if="summary.unbudgeted" class="text-muted-foreground border-t pt-3 text-sm">
                {{ formatBalance(summary.unbudgeted, true, 0) }} spent in categories without a
                budget
              </p>
            </template>
          </CardContent>
        </Card>
      </template>
    </div>
  </PageContainer>
</template>
