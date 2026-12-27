<script setup lang="ts">
import { computed, unref } from 'vue'

import FinanceTabs from '@/components/finance/FinanceTabs.vue'
import RecurrenceFilters from '@/components/finance/tx/RecurrenceFilters.vue'
import RecurrenceListItem from '@/components/finance/tx/RecurrenceListItem.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Card, CardContent } from '@/components/ui/card'
import { getCategoriesList } from '@/composables/categories'
import { useFilters } from '@/composables/filters'
import { useHistoryState } from '@/composables/navigation'
import { getRecurringTransactionList } from '@/composables/recurrences'
import {
  filterRecurringTransactions,
  sortRecurringTransactionsByNextOccurrence
} from '@/lib/recurrences'

const recurrences = getRecurringTransactionList()
const { error, pending } = recurrences
const categories = getCategoriesList()
const filterContext = useFilters({ byRecurrenceStatus: { status: 'active' } })
useHistoryState('recurrenceFilters', filterContext.filters)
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
</script>

<template>
  <PageContainer>
    <FinanceTabs>
      <AddButton
        label="New recurrence"
        :to="{ name: 'transaction-edit', query: { recurring: '1' } }"
      />
    </FinanceTabs>
    <PageHeader title="Recurring" />
    <Card>
      <CardContent class="flex flex-col gap-2 p-2">
        <RecurrenceFilters
          :filterContext="filterContext"
          :recurrences="recurrences"
          :categories="categories"
        />
        <StatusMessage v-if="error" kind="error">
          {{ error.message || 'Unable to load recurring transactions' }}
        </StatusMessage>
        <StatusMessage v-else-if="pending" kind="loading">
          Loading recurring transactions...
        </StatusMessage>
        <StatusMessage v-else-if="!displayedRecurrences.length">
          No recurring transactions found
        </StatusMessage>
        <RouterLink
          v-for="recurrence in displayedRecurrences"
          :key="recurrence.id"
          :to="{ name: 'recurrence-detail', params: { id: recurrence.id } }"
          class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
        >
          <RecurrenceListItem :transaction="recurrence" />
        </RouterLink>
      </CardContent>
    </Card>
  </PageContainer>
</template>
