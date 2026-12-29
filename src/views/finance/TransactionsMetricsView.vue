<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import SpendingTrendCard from '@/components/finance/trends/SpendingTrendCard.vue'
import SpendingTrendSkeleton from '@/components/finance/trends/SpendingTrendSkeleton.vue'
import TopPlacesCard from '@/components/finance/trends/TopPlacesCard.vue'
import SegmentedControl from '@/components/form/SegmentedControl.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import { getCategoriesList } from '@/composables/categories'
import { useHistoryState } from '@/composables/navigation'
import { getTransactionsInWindow } from '@/composables/transactions'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()
// The Budget and category pages use this range too.
const months = computed(() => settings.metrics.windowSize)
const ranges = [6, 12, 18, 24, 36].map((value) => ({
  value,
  label: `${value}`,
  ariaLabel: `${value} months`
}))

// Trends always run up to the current month.
const now = DateTime.now()
const { data: transactions, pending: transactionsPending } = getTransactionsInWindow(
  computed(() => now.startOf('month').minus({ months: months.value })),
  now.endOf('month')
)
const categories = getCategoriesList()
const pending = computed(() => transactionsPending.value || categories.pending.value)

const view = ref<{ split: 'category' | 'type'; focus?: string }>({ split: 'category' })
useHistoryState('trends', view)
const focused = computed(() =>
  view.value.split === 'category'
    ? categories.value.find(({ id }) => id === view.value.focus)
    : undefined
)
</script>

<template>
  <PageContainer>
    <FinanceHeader title="Trends">
      <AddTransactionButton />
    </FinanceHeader>

    <SegmentedControl
      :model-value="months"
      :options="ranges"
      label="Months to show"
      class="self-start"
      @update:model-value="settings.setMetricsWindow"
    >
      <span class="text-muted-foreground px-2" aria-hidden="true">months</span>
    </SegmentedControl>

    <SpendingTrendSkeleton v-if="pending" :months="months" />
    <SpendingTrendCard
      v-else
      v-model:split="view.split"
      v-model:focus="view.focus"
      :transactions="transactions"
      :categories="categories"
      :months="months"
    />
    <TopPlacesCard
      :transactions="transactions"
      :months="months"
      :category="focused"
      :loading="pending"
    />
  </PageContainer>
</template>
