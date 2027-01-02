<script setup lang="ts">
import { Calendar, ChevronRight, Plus, Receipt, Tag, TrendingUp, Wallet } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import BackLink from '@/components/finance/BackLink.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import BudgetEditor from '@/components/finance/budgets/BudgetEditor.vue'
import CategoryBudgetSummary from '@/components/finance/budgets/CategoryBudgetSummary.vue'
import CategorySwitcher from '@/components/finance/budgets/CategorySwitcher.vue'
import MonthlySpendingChart from '@/components/finance/charts/MonthlySpendingChart.vue'
import CategoryDetailSkeleton from '@/components/finance/details/CategoryDetailSkeleton.vue'
import DetailAmount from '@/components/finance/details/DetailAmount.vue'
import DetailRow from '@/components/finance/details/DetailRow.vue'
import TransactionList from '@/components/finance/lists/TransactionList.vue'
import SegmentedControl from '@/components/form/SegmentedControl.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { SkeletonText } from '@/components/ui/skeleton'
import { useCategoryBudgets } from '@/composables/budgets'
import { useCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useMonthPaging } from '@/composables/monthPaging'
import { useHistoryState } from '@/composables/navigation'
import { useTransactionsInWindow } from '@/composables/transactions'
import { formatBalance, getTransactionAmount } from '@/lib/balance'
import { getAllocatedBudget, getCategoryStats, OTHER_BUDGET_ID } from '@/lib/budgets'
import { categoryColors } from '@/lib/icons'
import { balanceTextVariants } from '@/lib/variants'
import { monthRanges, useSettingsStore } from '@/stores/settings'

const props = defineProps<{ id: string; m: number; y: number }>()

const { date } = useDateProps(props)

const settings = useSettingsStore()
// Shared by every category, and separate from the range of the Budget and Trends pages.
const months = computed(() => settings.category.windowSize)

// Set once "Show more" goes past the months above, to load all there is.
const everything = ref(false)
const { data: transactions, pending: transactionsPending } = useTransactionsInWindow(
  computed(() =>
    everything.value
      ? DateTime.fromSeconds(0)
      : date.value.startOf('month').minus({ months: months.value - 1 })
  ),
  computed(() => date.value.endOf('month'))
)
const categories = useCategoriesList()
const category = computed(() => categories.value.find(({ id }) => id === props.id))
const { records, budgets, total, pending: budgetsPending } = useCategoryBudgets()
const pending = computed(
  () =>
    // While everything loads, what is already here stays.
    (transactionsPending.value && !everything.value) ||
    categories.pending.value ||
    budgetsPending.value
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
const monthlyTotals = computed(() =>
  stats.value.trend.map((total, index) => ({
    start: date.value.startOf('month').minus({ months: months.value - 1 - index }),
    total
  }))
)
const found = computed(
  () =>
    !!(category.value || record.value || stats.value.current.length || stats.value.earlier.length)
)

// How many transactions from before the month are listed below its own.
const PAGE_SIZE = 10
const earlierShown = ref(0)
useHistoryState('earlierShown', earlierShown)
watch([() => props.id, () => props.m, () => props.y], () => (earlierShown.value = 0))
// Also covers returning to a page that had more shown.
watch(
  () => !pending.value && earlierShown.value > stats.value.earlier.length,
  (isShort) => {
    if (isShort) everything.value = true
  },
  { immediate: true }
)
const hasMore = computed(() => !everything.value || stats.value.earlier.length > earlierShown.value)
const listed = computed(() => [
  ...stats.value.current,
  ...stats.value.earlier.slice(0, earlierShown.value)
])
const money = (amount: number) => formatBalance(amount, true, 0)
// As in the lists, only income is colored.
const moneyClass = (amount: number) =>
  amount && income.value ? balanceTextVariants({ variant: 'credit' }) : ''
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

const { show, containerEl, contentEl } = useMonthPaging(date)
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
      <PageHeader title="">
        <template #before-title>
          <CategoryTile v-if="pending" :category="id" />
          <CategorySwitcher v-else :id="id" :name="name" :categories="categories" />
        </template>
        <template v-if="pending" #after-title>
          <span><SkeletonText class="w-40" /><span class="sr-only">Category</span></span>
        </template>
      </PageHeader>
    </div>
    <MonthHeader :date="date" @onChange="show" />

    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <CategoryDetailSkeleton v-if="pending" />
      <StatusMessage v-else-if="!found">Category not found.</StatusMessage>
      <template v-else>
        <Card>
          <CardContent class="space-y-5 pt-6 text-base">
            <CategoryBudgetSummary
              v-if="!income && budget !== undefined"
              :category="id"
              :label="name"
              :spent="stats.spent"
              :budget="budget"
              :month="date"
            />
            <DetailAmount
              v-else
              :type="income ? 'credit' : 'debit'"
              :caption="`${income ? 'Received' : 'Spent'} in ${date.monthLong}`"
            >
              {{ money(stats.spent) }}
            </DetailAmount>

            <BudgetEditor
              v-if="!income"
              :key="id"
              :id="id"
              :name="name"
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

            <DetailRow v-if="category" :icon="Tag">{{ kinds[category.type] }}</DetailRow>
            <DetailRow
              :icon="Wallet"
              :to="{
                name: 'transactions-list',
                query: { m: date.month, y: date.year, category: id }
              }"
            >
              {{ stats.count }} {{ stats.count === 1 ? 'transaction' : 'transactions' }} in
              {{ date.monthLong }}
            </DetailRow>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex-row flex-wrap items-center justify-between gap-3 pb-4">
            <CardTitle>Monthly {{ income ? 'income' : 'spending' }}</CardTitle>
            <SegmentedControl
              :model-value="months"
              :options="monthRanges"
              label="Months to show"
              size="sm"
              class="bg-muted"
              @update:model-value="settings.setCategoryWindow"
            >
              <span class="text-muted-foreground px-2" aria-hidden="true">months</span>
            </SegmentedControl>
          </CardHeader>
          <CardContent class="space-y-5 text-base">
            <MonthlySpendingChart
              :key="id"
              :class="categoryColors[id]"
              :months="monthlyTotals"
              :amount-class="moneyClass(1)"
              role="img"
              :aria-label="`${name} in each of ${months} months`"
            />
            <DetailRow
              v-for="figure in figures"
              :key="figure.label"
              :icon="figure.icon"
              :to="figure.to"
            >
              {{ figure.label }}
              <template #value>
                <span class="font-medium tabular-nums" :class="moneyClass(figure.amount)">
                  {{ money(figure.amount) }}
                </span>
              </template>
            </DetailRow>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex-row items-center justify-between gap-3 pb-4">
            <CardTitle>Transactions</CardTitle>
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
            <TransactionList :transactions="listed" />
            <div v-if="stats.earlier.length || hasMore" class="mt-2 flex gap-2">
              <Button
                v-if="hasMore || transactionsPending"
                :disabled="transactionsPending"
                variant="ghost"
                class="flex-1"
                @click="earlierShown += PAGE_SIZE"
              >
                {{ transactionsPending ? 'Loading...' : 'Show more' }}
              </Button>
              <Button v-if="earlierShown" variant="ghost" class="flex-1" @click="earlierShown = 0">
                Show less
              </Button>
            </div>
          </CardContent>
        </Card>
      </template>
    </div>
  </PageContainer>
</template>
