<script setup lang="ts">
import { useSwipe } from '@vueuse/core'
import { Calendar, ChevronRight, Plus, Receipt, Tag, TrendingUp, Wallet } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import WeeklySpendingChart from '@/components/charts/WeeklySpendingChart.vue'
import BackLink from '@/components/finance/BackLink.vue'
import BudgetEditor from '@/components/finance/BudgetEditor.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import TransactionList from '@/components/finance/tx/TransactionList.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { getCategory } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useSwipeNavigation } from '@/composables/swipeNavigation'
import { getTransactionsInWindow } from '@/composables/transactions'
import { formatBalance, getTransactionAmount } from '@/lib/balance'
import {
  getAllocatedBudget,
  getCategoryStats,
  getWeeklySpending,
  OTHER_BUDGET_ID
} from '@/lib/budgets'
import { categoryColors } from '@/lib/icons'
import { balanceTextVariants } from '@/lib/variants'
import { useSettingsStore } from '@/stores/settings'

const router = useRouter()
const props = defineProps<{ id: string; m: number; y: number }>()

const { date } = useDateProps(props)

const settings = useSettingsStore()
// The same range as the Budget and Trends pages.
const months = computed(() => settings.metrics.windowSize)

// Half a year of weekly bars.
const WEEKS = 26

const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  // Far enough back for both the monthly averages and the weekly chart.
  computed(() =>
    DateTime.min(
      date.value.startOf('month').minus({ months: months.value - 1 }),
      date.value.endOf('month').startOf('week').minus({ weeks: WEEKS })
    )
  ),
  computed(() => date.value.endOf('month'))
)
const category = getCategory(() => props.id)
const { records, budgets, total, pending: budgetsPending } = useCategoryBudgets()
const pending = computed(
  () => transactionsPending.value || category.pending.value || budgetsPending.value
)

const record = computed(() => budgets.value.find(({ id }) => id === props.id))
const budget = computed(() =>
  record.value ? (getTransactionAmount(record.value.amount) ?? 0) : undefined
)
// What this category's budget can be, given what the others have taken.
const available = computed(() =>
  Math.max(0, total.value - getAllocatedBudget(records.value, props.id))
)
const name = computed(() => category.value?.name ?? record.value?.name ?? props.id)
// Income is money in, and has no limit to budget.
const income = computed(() => props.id === 'income')
const kinds = { need: 'Need', want: 'Want', save: 'Savings' }

const stats = computed(() =>
  getCategoryStats(transactions.value, props.id, date.value, months.value)
)
const weeks = computed(() => getWeeklySpending(transactions.value, props.id, date.value, WEEKS))
const found = computed(() => !!(category.value || record.value || stats.value.recent.length))
const money = (amount: number) => formatBalance(amount, true, 0)
// Money in is positive and money spent negative; nothing is neither.
const moneyClass = (amount: number) =>
  amount ? balanceTextVariants({ variant: income.value ? 'credit' : 'debit' }) : ''
// The latest of the months that spent the most, if anything was spent at all.
const highest = computed(() => {
  const amount = Math.max(...stats.value.trend)
  const monthsAgo = stats.value.trend.length - 1 - stats.value.trend.lastIndexOf(amount)
  return { amount, month: amount > 0 ? date.value.minus({ months: monthsAgo }) : undefined }
})
const figures = computed(() => {
  const { amount, month } = highest.value
  return [
    { icon: Calendar, label: 'Monthly average', amount: stats.value.average },
    { icon: Receipt, label: 'Average transaction', amount: stats.value.perTransaction },
    {
      icon: TrendingUp,
      label: month ? `Highest month, ${month.toFormat('LLL yyyy')}` : 'Highest month',
      amount,
      to: month && {
        name: 'transactions-list',
        query: { m: month.month, y: month.year, category: props.id }
      }
    }
  ]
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
    <div>
      <BackLink
        :to="{ name: 'budgets', query: { m: date.month, y: date.year } }"
        label="Budget"
        returns
        class="pb-4"
      />
      <PageHeader :title="pending ? 'Category' : name">
        <template #after-title>
          <CategoryIcon
            v-if="!pending"
            :category="id"
            class="ml-2 inline size-7 align-[-0.125em]"
          />
        </template>
      </PageHeader>
    </div>
    <MonthHeader :date="date" @onChange="show" />

    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <StatusMessage v-if="pending" kind="loading">Loading category...</StatusMessage>
      <StatusMessage v-else-if="!found">Category not found.</StatusMessage>
      <template v-else>
        <Card>
          <CardContent class="space-y-5 pt-6 text-base">
            <div class="font-title">
              <p class="text-muted-foreground text-sm">
                {{ income ? 'Received' : 'Spent' }} in {{ date.monthLong }}
              </p>
              <p class="text-3xl font-semibold tabular-nums" :class="moneyClass(stats.spent)">
                {{ money(stats.spent) }}
              </p>
            </div>

            <BudgetEditor
              v-if="!income"
              :key="id"
              :id="id"
              :name="name"
              :spent="stats.spent"
              :budget="budget"
              :available="available"
              :total="total"
              :derived="id === OTHER_BUDGET_ID"
            >
              <template #actions>
                <Button variant="secondary" as-child>
                  <RouterLink :to="{ name: 'transaction-edit' }">
                    <Plus :size="20" class="mr-2" aria-hidden="true" /> Add transaction
                  </RouterLink>
                </Button>
              </template>
            </BudgetEditor>
            <Button v-else variant="secondary" as-child>
              <RouterLink :to="{ name: 'transaction-edit' }">
                <Plus :size="20" class="mr-2" aria-hidden="true" /> Add transaction
              </RouterLink>
            </Button>

            <div v-if="category" class="flex items-center gap-3">
              <Tag :size="20" />{{ kinds[category.type] }}
            </div>
            <RouterLink
              :to="{
                name: 'transactions-list',
                query: { m: date.month, y: date.year, category: id }
              }"
              class="hover:text-accent-typography flex items-center gap-3"
            >
              <Wallet :size="20" />
              {{ stats.count }} {{ stats.count === 1 ? 'transaction' : 'transactions' }} in
              {{ date.monthLong }}
              <ChevronRight :size="16" class="text-muted-foreground ml-auto" />
            </RouterLink>
            <component
              :is="figure.to ? RouterLink : 'div'"
              v-for="figure in figures"
              :key="figure.label"
              v-bind="figure.to ? { to: figure.to } : {}"
              class="flex items-center gap-3"
              :class="figure.to && 'hover:text-accent-typography'"
            >
              <component :is="figure.icon" :size="20" />
              <span class="flex items-center gap-1">
                {{ figure.label }}
                <ChevronRight v-if="figure.to" :size="16" class="text-muted-foreground" />
              </span>
              <span class="ml-auto font-medium tabular-nums" :class="moneyClass(figure.amount)">
                {{ money(figure.amount) }}
              </span>
            </component>
            <p class="text-muted-foreground font-serif text-sm">
              Averages cover the last {{ months }} months.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="pb-4">
            <CardTitle>Weekly {{ income ? 'income' : 'spending' }}</CardTitle>
            <p class="text-muted-foreground font-serif text-sm">Last {{ WEEKS }} weeks</p>
          </CardHeader>
          <CardContent>
            <WeeklySpendingChart
              :key="id"
              :class="categoryColors[id]"
              :weeks="weeks"
              :amount-class="moneyClass(1)"
              role="img"
              :aria-label="`${name} in each of ${WEEKS} weeks`"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex-row items-center justify-between gap-3 pb-4">
            <CardTitle>Recent</CardTitle>
            <RouterLink
              :to="{
                name: 'transactions-list',
                query: { m: date.month, y: date.year, category: id }
              }"
              class="hover:text-accent-typography flex items-center gap-1 font-sans text-sm font-medium"
            >
              View All
              <ChevronRight class="size-4" />
            </RouterLink>
          </CardHeader>
          <CardContent class="p-2 pt-0">
            <TransactionList :transactions="stats.recent" />
          </CardContent>
        </Card>
      </template>
    </div>
  </PageContainer>
</template>
