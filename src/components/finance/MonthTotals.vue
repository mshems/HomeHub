<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core'
import { BanknoteArrowDown, BanknoteArrowUp, PiggyBank, Wallet } from 'lucide-vue-next'
import { computed } from 'vue'

import { Card } from '@/components/ui/card'
import { SkeletonText } from '@/components/ui/skeleton'
import { balanceType, formatBalance } from '@/lib/balance'
import { balanceVariants } from '@/lib/variants'

/** What came in and went out in a month, and the difference, as a row of colored cards. */
const props = defineProps<{ income: number; spent: number; net: number; loading?: boolean }>()

const netLabel = computed(() => {
  if (props.loading || !props.net) return 'Net'
  return props.net > 0 ? 'Net gain' : 'Net loss'
})
const cards = computed(() => [
  {
    key: 'net',
    label: netLabel.value,
    icon: props.net >= 0 ? BanknoteArrowUp : BanknoteArrowDown,
    amount: props.net
  },
  { key: 'in', label: 'In', icon: PiggyBank, amount: props.income },
  { key: 'out', label: 'Out', icon: Wallet, amount: props.spent }
])

const screen = useBreakpoints({ ...breakpointsTailwind, phone: 375 })
const isSmall = screen.greaterOrEqual('sm')
const isPhone = screen.greaterOrEqual('phone')
// Cents are left out of all three where the longest amount would not fit with them.
const precision = computed(() => {
  const longest = Math.max(...cards.value.map(({ amount }) => Math.abs(amount)))
  return isSmall.value || (isPhone.value && longest < 9999.995) ? 2 : 0
})
</script>

<template>
  <dl class="grid grid-cols-3 gap-2" :aria-busy="loading">
    <Card
      v-for="card in cards"
      :key="card.key"
      class="min-w-0 px-3 py-2.5"
      :class="balanceVariants({ variant: balanceType(loading ? 0 : card.amount) })"
    >
      <dt class="flex items-center gap-1.5 text-sm">
        <component :is="card.icon" class="size-4 shrink-0 max-[374px]:hidden" aria-hidden="true" />
        <span class="truncate">{{ card.label }}</span>
      </dt>
      <dd class="font-title font-semibold whitespace-nowrap sm:text-xl">
        <SkeletonText v-if="loading" class="w-20" />
        <template v-else>{{ formatBalance(card.amount, true, precision) }}</template>
      </dd>
    </Card>
  </dl>
</template>
