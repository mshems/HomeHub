<script setup lang="ts">
import { computed } from 'vue'

import StatusMessage from '@/components/layout/StatusMessage.vue'
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { getCategoriesList } from '@/composables/categories'
import { formatBalance } from '@/lib/balance'
import { getSpendingByCategory } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'

const props = defineProps<{
  transactions: ITransaction[]
}>()

const categories = getCategoriesList()

const top = computed(() => {
  const spending = getSpendingByCategory(props.transactions)
  const total = spending.reduce((sum, { amount }) => sum + amount, 0)
  return spending.slice(0, 5).map(({ category, amount }) => ({
    id: category,
    name: categories.value.find(({ id }) => id === category)?.name ?? category,
    amount,
    share: Math.round((amount / total) * 100)
  }))
})
</script>

<template>
  <StatusMessage v-if="!top.length">No spending this month</StatusMessage>
  <ul v-else class="flex flex-col gap-3">
    <li v-for="category in top" :key="category.id" class="flex items-center gap-3">
      <CategoryIcon :category="category.id" class="size-6 shrink-0" />
      <div class="min-w-0 grow">
        <div class="flex justify-between gap-2">
          <span class="truncate capitalize">{{ category.name }}</span>
          <span class="font-medium tabular-nums">
            {{ formatBalance(category.amount, true, 0) }}
          </span>
        </div>
        <div
          class="bg-muted mt-1 h-1.5 overflow-hidden rounded-full"
          role="img"
          :aria-label="`${category.share}% of spending`"
        >
          <div class="bg-primary h-full rounded-full" :style="{ width: `${category.share}%` }" />
        </div>
      </div>
    </li>
  </ul>
</template>
