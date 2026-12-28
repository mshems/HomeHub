<script setup lang="ts">
import { PiggyBank, Wallet } from 'lucide-vue-next'
import { computed, ref, unref } from 'vue'

import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import CategoryIconLink from '@/components/finance/tx/CategoryIconLink.vue'
import FilterStatusRow from '@/components/finance/tx/FilterStatusRow.vue'
import RecurrenceFilters from '@/components/finance/tx/RecurrenceFilters.vue'
import RecurrenceListItem from '@/components/finance/tx/RecurrenceListItem.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Card, CardContent } from '@/components/ui/card'
import { getCategoriesList } from '@/composables/categories'
import { hasRecurrenceFilters, useFilters } from '@/composables/filters'
import { useMonthQuery } from '@/composables/monthQuery'
import { useHistoryState } from '@/composables/navigation'
import { getRecurringTransactionList } from '@/composables/recurrences'
import { getMonthlyCommitment } from '@/lib/financeSummary'
import {
  filterRecurringTransactions,
  sortRecurringTransactionsByNextOccurrence
} from '@/lib/recurrences'

const monthQuery = useMonthQuery()
const recurrences = getRecurringTransactionList()
const committed = computed(() => getMonthlyCommitment(recurrences.value))
const { error, pending } = recurrences
const categories = getCategoriesList()
const filterContext = useFilters({ byRecurrenceStatus: { status: 'active' } })
useHistoryState('recurrenceFilters', filterContext.filters)
const filtersOpen = ref(false)
const displayedRecurrences = computed(() =>
  sortRecurringTransactionsByNextOccurrence(
    filterRecurringTransactions(
      recurrences.value,
      unref(filterContext.filters.value.byRecurrenceStatus?.status) ?? 'active',
      undefined,
      unref(filterContext.filters.value.byCategory?.categories)
    )
  )
)
const displayedCommitment = computed(() => getMonthlyCommitment(displayedRecurrences.value))
</script>

<template>
  <PageContainer>
    <FinanceHeader title="Recurring">
      <AddButton
        label="New recurrence"
        :to="{ name: 'transaction-edit', query: { recurring: '1' } }"
      />
    </FinanceHeader>
    <div v-if="committed.income || committed.spent" class="flex flex-wrap gap-3">
      <BalanceMiniCard v-if="committed.income" :balance="committed.income" title="In per month">
        <PiggyBank aria-hidden="true" />
        <span class="sr-only">In</span>
        <template #append><span class="text-sm"> /mo</span></template>
      </BalanceMiniCard>
      <BalanceMiniCard :balance="-committed.spent" title="Out per month">
        <Wallet aria-hidden="true" />
        <span class="sr-only">Out</span>
        <template #append><span class="text-sm"> /mo</span></template>
      </BalanceMiniCard>
    </div>
    <Card>
      <CardContent class="flex flex-col gap-2 p-2">
        <RecurrenceFilters
          :filterContext="filterContext"
          :recurrences="recurrences"
          :categories="categories"
          v-model:open="filtersOpen"
        />
        <FilterStatusRow
          v-if="hasRecurrenceFilters(filterContext)"
          :label="`${displayedRecurrences.length} ${displayedRecurrences.length === 1 ? 'recurrence' : 'recurrences'}`"
          :total="displayedCommitment.net"
          :showClear="filtersOpen"
          @clear="filterContext.clearFilters"
        >
          <template #append><span class="text-sm"> /mo</span></template>
        </FilterStatusRow>
        <StatusMessage v-if="error" kind="error">
          {{ error.message || 'Unable to load recurring transactions' }}
        </StatusMessage>
        <StatusMessage v-else-if="pending" kind="loading">
          Loading recurring transactions...
        </StatusMessage>
        <StatusMessage v-else-if="!displayedRecurrences.length">
          No recurring transactions found
        </StatusMessage>
        <div v-for="recurrence in displayedRecurrences" :key="recurrence.id" class="relative">
          <RouterLink
            :to="{ name: 'recurrence-detail', params: { id: recurrence.id }, query: monthQuery }"
            class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
          >
            <RecurrenceListItem :transaction="recurrence" />
          </RouterLink>
          <CategoryIconLink :category="recurrence.category" :query="monthQuery" />
        </div>
      </CardContent>
    </Card>
  </PageContainer>
</template>
