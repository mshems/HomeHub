<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { useNavigation } from '@/composables/navigation'

const tabs = [
  // { name: 'finance', label: 'Overview' },
  { name: 'transactions-list', label: 'Transactions' },
  { name: 'transaction-metrics', label: 'Metrics' },
  { name: 'recurrences', label: 'Recurring' },
  { name: 'budgets', label: 'Budgets' }
]

const route = useRoute()
const { up } = useNavigation()
// The Overview is the parent of these pages, so return to it instead of adding a second copy.
const toOverview = (event: MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return
  event.preventDefault()
  up({ name: 'finance' }, { replace: true })
}
// Carry the chosen month across tabs.
const query = computed(() => {
  const { m, y } = route.query
  return m && y ? { m, y } : {}
})
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <!-- Tabs replace one another, so Back leaves Finance rather than retracing tabs. -->
    <nav aria-label="Finance" class="-ml-1.5 flex flex-wrap rounded-lg py-1 sm:-ml-3">
      <RouterLink
        v-for="tab in tabs"
        :key="tab.name"
        v-slot="{ href, navigate }"
        :to="{ name: tab.name, query: tab.name === 'finance' ? {} : query }"
        replace
        custom
      >
        <a
          :href="href"
          :aria-current="route.name === tab.name ? 'page' : undefined"
          class="focus-visible:ring-ring rounded-md px-1.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-hidden sm:px-3 sm:text-sm"
          :class="
            route.name === tab.name ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
          "
          @click="tab.name === 'finance' ? toOverview($event) : navigate($event)"
        >
          {{ tab.label }}
        </a>
      </RouterLink>
    </nav>
    <slot />
  </div>
</template>
