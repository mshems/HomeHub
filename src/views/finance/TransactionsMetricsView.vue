<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import FinanceHeader from '@/components/finance/FinanceHeader.vue'
import SpendingTrendCard from '@/components/finance/trends/SpendingTrendCard.vue'
import TopPlacesCard from '@/components/finance/trends/TopPlacesCard.vue'
import AddButton from '@/components/layout/AddButton.vue'
import PageContainer from '@/components/layout/PageContainer.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { getCategoriesList } from '@/composables/categories'
import { useHistoryState } from '@/composables/navigation'
import { getTransactionsInWindow } from '@/composables/transactions'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()
// The Budget and category pages use this range too.
const months = computed(() => settings.metrics.windowSize)
const ranges = [6, 12, 18, 24, 36]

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
      <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
    </FinanceHeader>

    <div
      class="bg-card font-title flex items-center self-start rounded-lg p-1 text-sm font-medium"
      role="group"
      aria-label="Months to show"
    >
      <button
        v-for="range in ranges"
        :key="range"
        type="button"
        class="focus-visible:ring-ring rounded-md px-3 py-1.5 tabular-nums focus-visible:ring-2 focus-visible:outline-hidden"
        :class="
          range === months
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:text-foreground'
        "
        :aria-pressed="range === months"
        :aria-label="`${range} months`"
        @click="settings.setMetricsWindow(range)"
      >
        {{ range }}
      </button>
      <span class="text-muted-foreground px-2" aria-hidden="true">months</span>
    </div>

    <StatusMessage v-if="pending" kind="loading">Loading trends...</StatusMessage>
    <template v-else>
      <SpendingTrendCard
        v-model:split="view.split"
        v-model:focus="view.focus"
        :transactions="transactions"
        :categories="categories"
        :months="months"
      />
      <TopPlacesCard :transactions="transactions" :months="months" :category="focused" />
    </template>
  </PageContainer>
</template>
