<script setup lang="ts">
import type { DateTime } from 'luxon'
import { RouterLink, useRoute } from 'vue-router'

import AddTransactionButton from '@/components/finance/AddTransactionButton.vue'
import BackLink from '@/components/finance/BackLink.vue'

/** Header of the pages that describe the same month. Their titles switch between them. */
defineProps<{ date: DateTime }>()

const pages = [
  { name: 'transactions-list', label: 'Transactions' },
  { name: 'budgets', label: 'Budget' }
]
const route = useRoute()
</script>

<template>
  <div>
    <BackLink :to="{ name: 'finance' }" label="Finance" class="pb-4" />
    <div class="flex min-h-10 items-center justify-between gap-3">
      <nav
        class="font-title flex items-center gap-3 text-xl font-semibold min-[380px]:gap-4 min-[380px]:text-2xl sm:gap-6 sm:text-[2rem]"
        aria-label="Month views"
      >
        <component
          :is="route.name === page.name ? 'h1' : 'div'"
          v-for="page in pages"
          :key="page.name"
        >
          <!-- Replaces the page, as changing the month does, so that Back leaves both. -->
          <RouterLink
            :to="{ name: page.name, query: { m: date.month, y: date.year } }"
            replace
            class="focus-visible:ring-ring flex h-10 items-center rounded-md focus-visible:ring-2 focus-visible:outline-hidden"
            :class="route.name !== page.name && 'text-muted-foreground hover:text-foreground'"
          >
            {{ page.label }}
          </RouterLink>
        </component>
      </nav>
      <AddTransactionButton />
    </div>
  </div>
</template>
