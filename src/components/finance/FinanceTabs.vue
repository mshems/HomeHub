<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const tabs = [
  { name: 'finance', label: 'Overview' },
  { name: 'transactions-list', label: 'Transactions' },
  { name: 'transaction-metrics', label: 'Metrics' },
  { name: 'recurrences', label: 'Recurring' }
]

const route = useRoute()
// Carry the chosen month across tabs.
const query = computed(() => {
  const { m, y } = route.query
  return m && y ? { m, y } : {}
})
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <!-- Tabs replace one another, so Back leaves Finance rather than retracing tabs. -->
    <nav aria-label="Finance" class="-ml-1.5 flex rounded-lg py-1 sm:-ml-3">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.name"
        :to="{ name: tab.name, query }"
        replace
        :aria-current="route.name === tab.name ? 'page' : undefined"
        class="focus-visible:ring-ring rounded-md px-1.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-hidden sm:px-3 sm:text-sm"
        :class="
          route.name === tab.name ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
        "
      >
        {{ tab.label }}
      </RouterLink>
    </nav>
    <slot />
  </div>
</template>
