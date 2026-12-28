<script setup lang="ts">
import { useSorted, useSwipe } from '@vueuse/core'
import { BanknoteArrowUp, BanknoteArrowDown } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import MonthlySpendingBar from '@/components/charts/MonthlySpendingBar.vue'
import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import FinanceTabs from '@/components/finance/FinanceTabs.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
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

const { transactions: monthTx, total } = useFilteredTransactions(
  transactions,
  useFilters({
    byMonth: { month, year }
  }).filters
)

const filterContext = useFilters({})
useHistoryState('transactionFilters', filterContext.filters)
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
    <MonthHeader
      :date="date"
      @onChange="(date) => router.replace({ query: { m: date.month, y: date.year } })"
    />

    <FinanceTabs>
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceTabs>

    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <div class="flex flex-row flex-wrap gap-3">
        <BalanceMiniCard :balance="total">
          <template v-if="total >= 0">
            <BanknoteArrowUp />
          </template>
          <template v-else>
            <BanknoteArrowDown />
          </template>
        </BalanceMiniCard>
        <!-- <BudgetMiniCard :spent="Math.abs(expenseTotal)" /> -->
        <!-- <template v-for="u of users" :key="u.id">
          <UserBalanceMiniCard :balance="useUserTransactions(u.id, ref(monthTx)).total" :user="u" />
        </template> -->
      </div>
      <div>
        <MonthlySpendingBar :transactions="monthTx" :month="date" :budget="monthlyBudget" />
      </div>

      <Card>
        <CardContent class="flex flex-col gap-2 p-2">
          <TransactionFilters
            :tx="monthTx"
            :users="users"
            :categories="categories"
            :filterContext="filterContext"
          />
          <div v-if="filterContext.hasFilters()" class="flex flex-row items-center gap-2">
            <Card class="bg-accent text-accent-foreground grow">
              <CardContent class="flex flex-row items-center justify-between gap-2 p-3">
                <div>{{ displayedTx.length }} transactions</div>
              </CardContent>
            </Card>
            <BalanceMiniCard :balance="displayedTotal">
              <template v-if="displayedTotal >= 0">
                <BanknoteArrowUp />
              </template>
              <template v-else>
                <BanknoteArrowDown />
              </template>
            </BalanceMiniCard>
          </div>

          <TransactionList :transactions="sortedTransactions" :loading="pending" />
        </CardContent>
      </Card>
    </div>
  </PageContainer>
</template>
