<script setup lang="ts">
import { useSorted } from '@vueuse/core'
import { BanknoteArrowDown, BanknoteArrowUp, PiggyBank, Wallet } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import MonthPageTabs from '@/components/finance/MonthPageTabs.vue'
import MonthlySpendingBar from '@/components/finance/charts/MonthlySpendingBar.vue'
import FilterStatusRow from '@/components/finance/filters/FilterStatusRow.vue'
import TransactionFilters from '@/components/finance/filters/TransactionFilters.vue'
import TransactionList from '@/components/finance/lists/TransactionList.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMonthlyBudget } from '@/composables/budgets'
import { useCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useFilters } from '@/composables/filters'
import { useMonthPaging } from '@/composables/monthPaging'
import { useHistoryState } from '@/composables/navigation'
import { useTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'
import { useUsersList } from '@/composables/users'
import { getPeriodTotals } from '@/lib/financeSummary'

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
const users = useUsersList()
const { data: transactions, pending } = useTransactionsInWindow(
  computed(() => date.value.startOf('month')),
  computed(() => date.value.endOf('month'))
)
const categories = useCategoriesList()
const { amount: monthlyBudget, pending: budgetPending } = useMonthlyBudget()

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
const filtersOpen = ref(false)
const { transactions: displayedTx, total: displayedTotal } = useFilteredTransactions(
  monthTx,
  filterContext.filters
)
const sortedTransactions = useSorted(displayedTx, (a, b) => b.timestamp - a.timestamp)

const { show, containerEl, contentEl } = useMonthPaging(date)
</script>

<template>
  <PageContainer ref="containerEl">
    <FinanceHeader title="Transactions">
      <AddTransactionButton />
    </FinanceHeader>

    <MonthHeader :date="date" @onChange="show" />
    <MonthPageTabs :date="date" />

    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <div class="flex flex-wrap gap-3">
        <BalanceMiniCard :balance="totals.income" :loading="pending" title="In">
          <PiggyBank aria-hidden="true" />
          <span class="sr-only">In</span>
        </BalanceMiniCard>
        <BalanceMiniCard :balance="totals.spent" :loading="pending" title="Out">
          <Wallet aria-hidden="true" />
          <span class="sr-only">Out</span>
        </BalanceMiniCard>
        <BalanceMiniCard :balance="totals.net" :loading="pending" title="Net">
          <!-- Which icon it is depends on the amount. -->
          <Skeleton v-if="pending" class="size-6" />
          <component
            v-else
            :is="totals.net >= 0 ? BanknoteArrowUp : BanknoteArrowDown"
            aria-hidden="true"
          />
          <span class="sr-only">{{ totals.net >= 0 ? 'Net gain' : 'Net loss' }}</span>
        </BalanceMiniCard>
      </div>

      <MonthlySpendingBar
        :transactions="monthTx"
        :month="date"
        :budget="monthlyBudget"
        :loading="pending || budgetPending"
      />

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
