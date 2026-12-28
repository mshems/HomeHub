<script setup lang="ts">
import { useSorted, useSwipe } from '@vueuse/core'
import { BanknoteArrowDown, BanknoteArrowUp, PiggyBank, Wallet, X } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref, unref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import MonthlySpendingBar from '@/components/charts/MonthlySpendingBar.vue'
import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import TransactionFilters from '@/components/finance/tx/TransactionFilters.vue'
import TransactionList from '@/components/finance/tx/TransactionList.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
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

// A category can be preselected by the link that led here.
const route = useRoute()
const { category } = route.query
const filterContext = useFilters(
  typeof category === 'string' ? { byCategory: { categories: [category] } } : {}
)
useHistoryState('transactionFilters', filterContext.filters)
const selectedCategories = computed(
  () => unref(filterContext.filters.value.byCategory?.categories) ?? []
)
const categoryName = (id: string) => categories.value.find((item) => item.id === id)?.name ?? id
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
      <div class="flex flex-wrap gap-3">
        <BalanceMiniCard :balance="totals.income" title="In">
          <PiggyBank aria-hidden="true" />
          <span class="sr-only">In</span>
        </BalanceMiniCard>
        <BalanceMiniCard :balance="totals.spent" title="Out">
          <Wallet aria-hidden="true" />
          <span class="sr-only">Out</span>
        </BalanceMiniCard>
        <BalanceMiniCard :balance="totals.net" title="Net">
          <component
            :is="totals.net >= 0 ? BanknoteArrowUp : BanknoteArrowDown"
            aria-hidden="true"
          />
          <span class="sr-only">{{ totals.net >= 0 ? 'Net gain' : 'Net loss' }}</span>
        </BalanceMiniCard>
      </div>

      <MonthlySpendingBar :transactions="monthTx" :month="date" :budget="monthlyBudget" />

      <Card>
        <CardContent class="flex flex-col gap-2 p-2">
          <TransactionFilters
            :tx="monthTx"
            :users="users"
            :categories="categories"
            :filterContext="filterContext"
          />
          <div v-if="filterContext.hasFilters()" class="flex flex-wrap items-center gap-2 px-2">
            <Button
              v-for="id in selectedCategories"
              :key="id"
              variant="secondary"
              size="sm"
              class="capitalize"
              :aria-label="`Remove ${categoryName(id)} filter`"
              @click="filterContext.toggleCategory(id)"
            >
              <CategoryIcon :category="id" class="mr-1.5 size-4" />
              {{ categoryName(id) }}
              <X class="ml-1.5 size-4" />
            </Button>
            <span class="font-title text-muted-foreground ml-auto text-sm tabular-nums">
              {{ displayedTx.length }}
              {{ displayedTx.length === 1 ? 'transaction' : 'transactions' }} ·
              {{ formatBalance(displayedTotal, false, 2) }}
            </span>
          </div>

          <TransactionList :transactions="sortedTransactions" :loading="pending" />
        </CardContent>
      </Card>
    </div>
  </PageContainer>
</template>
