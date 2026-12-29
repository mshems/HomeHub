<script setup lang="ts">
import { PiggyBank, Wallet } from 'lucide-vue-next'
import type { DateTime } from 'luxon'
import { RouterLink, useRoute } from 'vue-router'

/** Switches between the pages that describe the same month, keeping that month. */
defineProps<{ date: DateTime }>()

const pages = [
  { name: 'transactions-list', label: 'Transactions', icon: Wallet },
  { name: 'budgets', label: 'Budget', icon: PiggyBank }
]
const route = useRoute()
</script>

<template>
  <nav
    class="bg-card font-title flex gap-1 rounded-lg p-1 text-sm font-medium"
    aria-label="Month views"
  >
    <!-- Replaces the page, as changing the month does, so that Back leaves both. -->
    <RouterLink
      v-for="page in pages"
      :key="page.name"
      :to="{ name: page.name, query: { m: date.month, y: date.year } }"
      replace
      class="focus-visible:ring-ring flex h-9 flex-1 items-center justify-center gap-2 rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
      :class="
        route.name === page.name
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground'
      "
    >
      <component :is="page.icon" class="size-4" aria-hidden="true" />
      {{ page.label }}
    </RouterLink>
  </nav>
</template>
