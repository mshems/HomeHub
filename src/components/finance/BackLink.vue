<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'
import { computed } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'

import { useNavigation } from '@/composables/navigation'

const props = defineProps<{
  to: RouteLocationRaw
  label: string
  /** Name the page we came from and return there, using `to` only when opened directly. */
  returns?: boolean
  // Set on forms, so that following the link does not leave them in the history.
  replace?: boolean
}>()

const pages: Record<string, string> = {
  dashboard: 'Home',
  finance: 'Finance',
  'transactions-list': 'Transactions',
  budgets: 'Budget',
  'transaction-metrics': 'Trends',
  recurrences: 'Recurring',
  'recurrence-detail': 'Series',
  'category-detail': 'Category',
  'transaction-detail': 'Transaction'
}

const route = useRoute()
const router = useRouter()
const { up } = useNavigation()

// The month may have been changed since leaving the page being returned to.
const monthPages = ['finance', 'budgets', 'transactions-list', 'category-detail']
const keepMonth = (previous: string) => {
  const { m, y } = route.query
  const { name, path, query } = router.resolve(previous)
  if (!m || !y || !monthPages.includes(String(name))) return previous
  return router.resolve({ path, query: { ...query, m, y } }).fullPath
}

const target = computed(() => {
  // History state is not reactive, but it only changes along with the route.
  void route.fullPath
  const previous = props.returns ? router.options.history.state.back : undefined
  if (typeof previous === 'string') {
    const label = pages[String(router.resolve(previous).name)]
    if (label) return { to: keepMonth(previous), label }
  }
  return { to: props.to, label: props.label }
})
const href = computed(() => router.resolve(target.value.to).href)

const onClick = (event: MouseEvent) => {
  // Leave modified clicks to the browser so the link can still open in a new tab.
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  up(target.value.to, { replace: props.replace })
}
</script>

<template>
  <a
    :href="href"
    class="font-title text-muted-foreground hover:text-foreground focus-visible:ring-ring -ml-1 flex w-fit items-center gap-1 rounded-md py-1 pr-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-hidden"
    @click="onClick"
  >
    <ChevronLeft class="size-4" />
    {{ target.label }}
  </a>
</template>
