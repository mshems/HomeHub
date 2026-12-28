<script setup lang="ts">
import { useSorted, useSwipe } from '@vueuse/core'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import MonthlySpendingBar from '@/components/charts/MonthlySpendingBar.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import FilterStatusRow from '@/components/finance/tx/FilterStatusRow.vue'
import TransactionFilters from '@/components/finance/tx/TransactionFilters.vue'
import TransactionList from '@/components/finance/tx/TransactionList.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import { Card, CardContent } from '@/components/ui/card'
import { useMonthlyBudget } from '@/composables/budgets'
import { getCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useFilters } from '@/composables/filters'
import { useHistoryState } from '@/composables/navigation'
import { useSwipeNavigation } from '@/composables/swipeNavigation'
import { getTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'
import { getUsersList } from '@/composables/users'
import { formatBalance } from '@/lib/balance'
import { getPeriodTotals } from '@/lib/financeSummary'

const router = useRouter()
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
const users = getUsersList()
const { data: transactions, pending } = getTransactionsInWindow(
  computed(() => date.value.startOf('month')),
  computed(() => date.value.endOf('month'))
)
const categories = getCategoriesList()
const { amount: monthlyBudget } = useMonthlyBudget()

const { transactions: monthTx } = useFilteredTransactions(
  transactions,
  useFilters({
    byMonth: { month, year }
  }).filters
)
const totals = computed(() =>
  getPeriodTotals(monthTx.value, date.value.startOf('month'), date.value.endOf('month'))
)
const summary = computed(() => {
  const { income, spent, net } = totals.value
  return [
    { label: 'In', amount: income, color: 'text-positive-typography' },
    { label: 'Out', amount: spent, color: '' },
    {
      label: net >= 0 ? 'Net gain' : 'Net loss',
      amount: net,
      color: net >= 0 ? 'text-positive-typography' : 'text-negative-typography'
    }
  ]
})

// A category can be preselected by the link that led here.
const route = useRoute()
const { category } = route.query
const filterContext = useFilters(
  typeof category === 'string' ? { byCategory: { categories: [category] } } : {}
)
useHistoryState('transactionFilters', filterContext.filters)
const filtersOpen = ref(false)
const { transactions: displayedTx, total: displayedTotal } = useFilteredTransactions(
  monthTx,
  filterContext.filters
)
const sortedTransactions = useSorted(displayedTx, (a, b) => b.timestamp - a.timestamp)

// Swipe gesture handling
const containerEl = ref<InstanceType<typeof PageContainer>>()
const contentEl = ref<HTMLElement>()
const { animateAndNavigate } = useSwipeNavigation(contentEl)

useSwipe(() => containerEl.value?.$el, {
  onSwipeEnd(e, direction) {
    if (direction === 'right') {
      // Swipe right - go to previous month
      const previousMonth = date.value.minus({ months: 1 })
      animateAndNavigate('right', () =>
        router.replace({ query: { m: previousMonth.month, y: previousMonth.year } })
      )
    } else if (direction === 'left') {
      // Swipe left - go to next month
      const nextMonth = date.value.plus({ months: 1 })
      animateAndNavigate('left', () =>
        router.replace({ query: { m: nextMonth.month, y: nextMonth.year } })
      )
    }
  }
})
</script>

<template>
  <PageContainer ref="containerEl">
    <FinanceHeader title="Transactions">
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceHeader>

    <MonthHeader
      :date="date"
      @onChange="(date) => router.replace({ query: { m: date.month, y: date.year } })"
    />

    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <Card>
        <CardContent class="p-4">
          <dl class="flex flex-wrap justify-between gap-x-4 gap-y-2">
            <div v-for="item in summary" :key="item.label">
              <dt class="text-muted-foreground text-sm">{{ item.label }}</dt>
              <dd class="font-title font-semibold tabular-nums sm:text-xl" :class="item.color">
                {{ formatBalance(item.amount, true) }}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <MonthlySpendingBar :transactions="monthTx" :month="date" :budget="monthlyBudget" />

      <Card>
        <CardContent class="flex flex-col gap-2 p-2">
          <TransactionFilters
            v-model:open="filtersOpen"
            :tx="monthTx"
            :users="users"
            :categories="categories"
            :filterContext="filterContext"
          />
          <FilterStatusRow
            v-if="filterContext.hasFilters()"
            :label="`${displayedTx.length} transactions`"
            :total="displayedTotal"
            :showClear="filtersOpen"
            @clear="filterContext.clearFilters"
          />

          <TransactionList :transactions="sortedTransactions" :loading="pending" />
        </CardContent>
      </Card>
    </div>
  </PageContainer>
</template>
