<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import MonthBars from '@/components/charts/MonthBars.vue'
import NeedsWantsSavedBar from '@/components/charts/NeedsWantsSavedBar.vue'
import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import BudgetPace from '@/components/finance/BudgetPace.vue'
import BudgetProgress from '@/components/finance/BudgetProgress.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MonthHeader from '@/components/finance/MonthHeader.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { useCategoryBudgets } from '@/composables/budgets'
import { useCategoriesList } from '@/composables/categories'
import { useDateProps } from '@/composables/dateProps'
import { useMonthPaging } from '@/composables/monthPaging'
import { useTransactionsInWindow } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import {
  getAllocatedBudget,
  getBudgetSummary,
  getSpendingHistory,
  isSpendingCategory,
  OTHER_BUDGET_ID
} from '@/lib/budgets'
import { categoryColors, defaultCategoryColor } from '@/lib/icons'
import { useSettingsStore } from '@/stores/settings'

const props = defineProps<{ m: number; y: number }>()

const { date } = useDateProps(props)

const settings = useSettingsStore()
// The same range as the Trends page.
const months = computed(() => settings.metrics.windowSize)

const { data: transactions, pending: transactionsPending } = useTransactionsInWindow(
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
const categories = useCategoriesList()
const overAllocated = computed(() => getAllocatedBudget(records.value) - monthlyBudget.value)
const pending = computed(
  () => transactionsPending.value || categories.pending.value || budgetsPending.value
)

const summary = computed(() => getBudgetSummary(monthTx.value, budgets.value))
const history = computed(() => getSpendingHistory(transactions.value, date.value, months.value))
const finished = computed(() => date.value.endOf('month') < DateTime.now())
// This month's income is still coming in, so it is measured against earlier months' average.
const income = computed(() => {
  const totals = history.value.get('income') ?? []
  const own = totals[totals.length - 1] ?? 0
  const earlier = totals.slice(0, -1).filter((total) => total > 0)
  const averaged = !finished.value && earlier.length > 0
  const amount = averaged ? earlier.reduce((sum, total) => sum + total, 0) / earlier.length : own
  return { amount, averaged }
})
// Months in the small chart of each category.
const BAR_MONTHS = 6
// Budgets closest to (or furthest over) their limit first, then "other". As on the Overview, that
// one covers every category without a budget of its own, which are listed under it.
const categoryRows = computed(() => {
  const budgeted = new Map(summary.value.categories.map((item) => [item.id, item]))
  const ids = new Set([...categories.value.map(({ id }) => id), ...budgeted.keys()])
  const rows = [...ids].filter(isSpendingCategory).map((id) => {
    const trend = (history.value.get(id) ?? new Array<number>(months.value).fill(0)).slice(
      -BAR_MONTHS
    )
    const item = budgeted.get(id)
    return {
      id,
      label: categories.value.find((category) => category.id === id)?.name ?? item?.name ?? id,
      spent: trend[trend.length - 1],
      budget: item?.budget,
      trend
    }
  })
  const used = ({ spent, budget }: (typeof rows)[number]) => spent / (budget || 1)
  const own = rows
    .filter(({ id, budget }) => id !== OTHER_BUDGET_ID && budget !== undefined)
    .sort((a, b) => used(b) - used(a) || b.spent - a.spent || a.label.localeCompare(b.label))
  const unbudgeted = rows
    .filter(({ budget }) => budget === undefined)
    .sort((a, b) => b.spent - a.spent || a.label.localeCompare(b.label))
  const other = rows
    .filter(({ id }) => id === OTHER_BUDGET_ID)
    .map((row) => ({
      ...row,
      spent: row.spent + summary.value.unbudgeted,
      trend: row.trend.map((total, index) =>
        unbudgeted.reduce((sum, { trend }) => sum + trend[index], total)
      )
    }))
  return { budgeted: [...own, ...other], unbudgeted }
})
const categoryLink = (id: string) => ({
  name: 'category-detail',
  params: { id },
  query: { m: date.value.month, y: date.value.year }
})

const { show, containerEl, contentEl } = useMonthPaging(date)
</script>

<template>
  <PageContainer ref="containerEl">
    <FinanceHeader title="Budget">
      <AddTransactionButton />
    </FinanceHeader>
    <MonthHeader :date="date" @onChange="show" />
    <div ref="contentEl" class="flex flex-col gap-4 overflow-hidden">
      <WidgetCard
        title="Spending"
        :to="{ name: 'transactions-list', query: { m: date.month, y: date.year } }"
      >
        <BudgetPace
          :transactions="transactions"
          :budget="monthlyBudget"
          :month="date"
          :loading="pending"
        />
      </WidgetCard>

      <NeedsWantsSavedBar
        :transactions="monthTx"
        :categories="categories"
        :income="income.amount"
        :averaged="income.averaged"
        :finished="finished"
        :loading="pending"
      />

      <Card>
        <CardHeader class="pb-4">
          <CardTitle>Categories</CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-2 p-2 pt-0">
          <LoadingRegion v-if="pending" label="Loading budgets..." class="flex flex-col gap-2">
            <!-- Laid out like BudgetProgress. -->
            <div v-for="row in 8" :key="row" class="flex flex-col gap-2 p-3">
              <div class="flex items-center gap-2 sm:gap-3">
                <Skeleton class="size-8 shrink-0 rounded-lg sm:size-10" />
                <span class="min-w-0 grow"><SkeletonText class="w-24" /></span>
                <Skeleton class="h-8 w-12 shrink-0" />
                <div class="w-28 shrink-0 text-right">
                  <div><SkeletonText class="w-12" /></div>
                  <div class="font-serif text-sm"><SkeletonText class="w-14" /></div>
                </div>
              </div>
              <Skeleton class="h-2 rounded-full" />
            </div>
          </LoadingRegion>
          <template v-else>
            <p
              v-if="overAllocated >= 0.005"
              class="text-negative-typography px-3 font-serif text-sm"
            >
              Category budgets are {{ formatBalance(overAllocated, true, 0) }} over the
              {{ formatBalance(monthlyBudget, true, 0) }} spending budget.
            </p>
            <StatusMessage v-if="!categoryRows.budgeted.length">No categories yet</StatusMessage>
            <RouterLink
              v-for="item in categoryRows.budgeted"
              :key="item.id"
              :to="categoryLink(item.id)"
              class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
            >
              <Card :hoverable="true">
                <CardContent class="p-3">
                  <BudgetProgress :label="item.label" :spent="item.spent" :budget="item.budget">
                    <template #icon>
                      <CategoryTile :category="item.id" class="size-8 sm:size-10" />
                    </template>
                    <template #chart>
                      <MonthBars
                        :class="categoryColors[item.id]"
                        :totals="item.trend"
                        :label="`${item.label} spending in the last ${BAR_MONTHS} months`"
                      />
                    </template>
                  </BudgetProgress>
                </CardContent>
              </Card>
            </RouterLink>
            <div v-if="categoryRows.unbudgeted.length" class="px-3 pb-3 pl-13 sm:pl-16">
              <p class="text-muted-foreground mb-1 text-sm">
                Includes categories without their own budget
              </p>
              <ul>
                <li v-for="item in categoryRows.unbudgeted" :key="item.id">
                  <RouterLink
                    :to="categoryLink(item.id)"
                    class="hover:text-accent-typography focus-visible:ring-ring flex min-h-9 items-center gap-2 rounded-md text-sm focus-visible:ring-2 focus-visible:outline-hidden"
                  >
                    <CategoryIcon
                      :category="item.id"
                      class="size-4 shrink-0"
                      :class="categoryColors[item.id] ?? defaultCategoryColor"
                    />
                    <span class="min-w-0 grow truncate capitalize">{{ item.label }}</span>
                    <span class="tabular-nums">{{ formatBalance(item.spent, true, 0) }}</span>
                  </RouterLink>
                </li>
              </ul>
            </div>
          </template>
        </CardContent>
      </Card>
    </div>
  </PageContainer>
</template>
