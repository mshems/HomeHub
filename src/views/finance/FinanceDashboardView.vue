<script setup lang="ts">
import { useSwipe } from '@vueuse/core'
import { BanknoteArrowDown, BanknoteArrowUp, PiggyBank, Wallet } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import BudgetMiniCard from '@/components/finance/BudgetMiniCard.vue'
import FinanceTabs from '@/components/finance/FinanceTabs.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import TransactionList from '@/components/finance/tx/TransactionList.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { useDateProps } from '@/composables/dateProps'
import { useFilters } from '@/composables/filters'
import { useSwipeNavigation } from '@/composables/swipeNavigation'
import { getTransactionsInWindow, useFilteredTransactions } from '@/composables/transactions'
import { getRecentTransactions, getUpcomingTransactions } from '@/lib/financeSummary'

const UPCOMING_DAYS = 30

const router = useRouter()
const props = defineProps<{ m: number; y: number }>()

const { month, year, date } = useDateProps(props)
const isCurrentMonth = computed(() => date.value.hasSame(DateTime.now(), 'month'))
const query = computed(() => ({ m: month.value, y: year.value }))

const { data: transactions, pending } = getTransactionsInWindow(
  computed(() => date.value.startOf('month')),
  computed(() => date.value.endOf('month'))
)
const { transactions: monthTx, total: net } = useFilteredTransactions(
  transactions,
  useFilters({ byMonth: { month, year } }).filters
)

const { total: income } = useFilteredTransactions(
  monthTx,
  useFilters({ byCategory: { categories: ['income'] } }).filters
)

const { total: spent } = useFilteredTransactions(
  monthTx,
  useFilters({ byNotCategory: { categories: ['income'] } }).filters
)

const recent = computed(() => getRecentTransactions(monthTx.value, 5))

// Upcoming is relative to today, so it needs its own window into next month.
const now = DateTime.now()
const { data: nearbyTx, pending: upcomingPending } = getTransactionsInWindow(
  now.startOf('day'),
  now.plus({ days: UPCOMING_DAYS }).endOf('day')
)
const upcoming = computed(() => getUpcomingTransactions(nearbyTx.value, UPCOMING_DAYS).slice(0, 5))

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
    <FinanceTabs>
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceTabs>
    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <StatusMessage v-if="pending" kind="loading">Loading finances...</StatusMessage>
      <template v-else>
        <div class="flex flex-row flex-wrap gap-3">
          <BalanceMiniCard :balance="income"><PiggyBank /></BalanceMiniCard>
          <BalanceMiniCard :balance="spent"><Wallet /></BalanceMiniCard>
          <BalanceMiniCard :balance="net">
            <template v-if="net >= 0">
              <BanknoteArrowUp />
            </template>
            <template v-else>
              <BanknoteArrowDown />
            </template>
          </BalanceMiniCard>
          <BudgetMiniCard :spent="spent" />
        </div>
        <!-- <MonthlySpendingBar :transactions="monthTx" :month="date" /> -->

        <div class="grid grid-cols-1 items-start gap-4" :class="isCurrentMonth && 'sm:grid-cols-2'">
          <!-- <WidgetCard title="Top categories" :to="{ name: 'transaction-metrics', query }">
            <TopCategories :transactions="monthTx" />
          </WidgetCard> -->
          <WidgetCard title="Recent transactions" :to="{ name: 'transactions-list', query }">
            <TransactionList :transactions="recent" />
          </WidgetCard>
          <WidgetCard v-if="isCurrentMonth" title="Upcoming" :to="{ name: 'recurrences', query }">
            <p class="text-muted-foreground -mt-4 text-sm">Next {{ UPCOMING_DAYS }} days</p>
            <TransactionList :transactions="upcoming" :loading="upcomingPending" />
          </WidgetCard>
        </div>
      </template>
    </div>
  </PageContainer>
</template>
