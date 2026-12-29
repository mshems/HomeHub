<script setup lang="ts">
import { computed, ref, unref } from 'vue'

import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import MonthTotals from '@/components/finance/MonthTotals.vue'
import FilterStatusRow from '@/components/finance/filters/FilterStatusRow.vue'
import RecurrenceFilters from '@/components/finance/filters/RecurrenceFilters.vue'
import FinanceListSkeleton from '@/components/finance/lists/FinanceListSkeleton.vue'
import ListItemLink from '@/components/finance/lists/ListItemLink.vue'
import RecurrenceListItem from '@/components/finance/lists/RecurrenceListItem.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Card, CardContent } from '@/components/ui/card'
import { useCategoriesList } from '@/composables/categories'
import { hasRecurrenceFilters, useFilters } from '@/composables/filters'
import { useHistoryState } from '@/composables/navigation'
import { useRecurringTransactionsList } from '@/composables/recurrences'
import { getMonthlyCommitment } from '@/lib/financeSummary'
import {
  filterRecurringTransactions,
  sortRecurringTransactionsByNextOccurrence
} from '@/lib/recurrences'

const recurrences = useRecurringTransactionsList()
const committed = computed(() => getMonthlyCommitment(recurrences.value))
const { error, pending } = recurrences
const categories = useCategoriesList()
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
    <MonthTotals
      v-if="pending || committed.income || committed.spent"
      :income="committed.income"
      :spent="-committed.spent"
      :loading="pending"
      hideEmpty
      perMonth
    />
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
        <FinanceListSkeleton
          v-else-if="pending"
          label="Loading recurring transactions..."
          :count="5"
          class="gap-2"
        />
        <StatusMessage v-else-if="!displayedRecurrences.length">
          No recurring transactions found
        </StatusMessage>
        <ListItemLink
          v-for="recurrence in displayedRecurrences"
          :key="recurrence.id"
          :to="{ name: 'recurrence-detail', params: { id: recurrence.id } }"
          :category="recurrence.category"
        >
          <RecurrenceListItem :transaction="recurrence" />
        </ListItemLink>
      </CardContent>
    </Card>
  </PageContainer>
</template>
