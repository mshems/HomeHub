<script setup lang="ts">
import { BanknoteArrowDown, BanknoteArrowUp, FilterX } from 'lucide-vue-next'

import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

defineProps<{
  label: string
  total: number
  /** Whether filters are selected, which the label's card highlights. */
  active: boolean
  loading?: boolean
  /** Offered here while the filter drawer is open, in place of the drawer header. */
  showClear: boolean
}>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
  <div class="flex flex-row items-stretch gap-2">
    <Card :variant="active ? 'accent' : 'muted'" class="min-w-0 grow text-sm sm:text-base">
      <CardContent class="flex h-full flex-row items-center justify-between gap-2 p-3">
        <SkeletonText v-if="loading" class="w-28" />
        <div v-else>{{ label }}</div>
      </CardContent>
    </Card>
    <Button
      v-if="showClear"
      variant="accent"
      class="h-auto shrink-0 rounded-lg px-2.5 sm:px-3"
      type="button"
      aria-label="Clear filters"
      @click="emit('clear')"
    >
      <FilterX class="size-6" />
    </Button>
    <Skeleton v-if="loading" class="h-12 w-32 shrink-0 rounded-lg" />
    <BalanceMiniCard v-else :balance="total" compact>
      <component :is="total >= 0 ? BanknoteArrowUp : BanknoteArrowDown" />
      <template #append><slot name="append" /></template>
    </BalanceMiniCard>
  </div>
</template>
