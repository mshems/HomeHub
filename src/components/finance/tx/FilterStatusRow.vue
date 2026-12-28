<script setup lang="ts">
import { BanknoteArrowDown, BanknoteArrowUp, FilterX } from 'lucide-vue-next'

import BalanceMiniCard from '@/components/finance/BalanceMiniCard.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

defineProps<{
  label: string
  total: number
  /** Offered here while the filter drawer is open, in place of the drawer header. */
  showClear: boolean
}>()
const emit = defineEmits<{ clear: [] }>()
</script>

<template>
  <div class="flex flex-row items-center gap-2">
    <Card class="bg-accent text-accent-foreground grow">
      <CardContent class="flex flex-row items-center justify-between gap-2 p-3">
        <div>{{ label }}</div>
      </CardContent>
    </Card>
    <Button
      v-if="showClear"
      variant="accent"
      class="h-auto self-stretch rounded-lg px-3"
      type="button"
      aria-label="Clear filters"
      @click="emit('clear')"
    >
      <FilterX class="size-6" />
    </Button>
    <BalanceMiniCard :balance="total">
      <component :is="total >= 0 ? BanknoteArrowUp : BanknoteArrowDown" />
      <template #append><slot name="append" /></template>
    </BalanceMiniCard>
  </div>
</template>
