<script setup lang="ts">
import { computed, type Ref } from 'vue'

import { Button, type ButtonVariants } from '@/components/ui/button'
import { useFilters } from '@/composables/filters'
import { useFilteredTransactions } from '@/composables/transactions'
import { formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

const emit = defineEmits(['toggle'])
const props = defineProps<{
  value: string
  transactions?: Ref<ITransaction[]>
  count?: number
  active: boolean
}>()
const { total } = useFilteredTransactions(
  computed(() => props.transactions?.value ?? []),
  useFilters({}).filters
)
const variant = computed(() => {
  if (total.value < 0) return props.active ? 'negative' : 'negativeoutline'
  if (total.value > 0) return props.active ? 'positive' : 'positiveoutline'
  else return props.active ? 'secondary' : 'secondaryoutline'
})
</script>

<template>
  <Button :variant="variant as ButtonVariants['variant']" @click="emit('toggle', value)" size="sm">
    <div class="flex w-full items-center justify-between text-sm">
      <slot />
      <div>{{ count ?? formatBalance(total, true) }}</div>
    </div>
  </Button>
</template>
