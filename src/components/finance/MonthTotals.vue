<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core'
import { BanknoteArrowDown, BanknoteArrowUp, PiggyBank, Wallet } from 'lucide-vue-next'
import { computed } from 'vue'

import { Card } from '@/components/ui/card'
import { SkeletonText } from '@/components/ui/skeleton'
import { balanceType, formatBalance } from '@/lib/balance'
import { balanceVariants } from '@/lib/variants'

/** What comes in and goes out in a month, and the difference, as a row of colored cards. */
const props = defineProps<{
  income: number
  spent: number
  /** Has no card if not given, which leaves more room for the others. */
  net?: number
  loading?: boolean
  /** Leaves out the cards with nothing in them. */
  hideEmpty?: boolean
  /** Marks the amounts as monthly, for when they are not those of one month. */
  perMonth?: boolean
}>()

const netLabel = computed(() => {
  if (props.loading || !props.net) return 'Net'
  return props.net > 0 ? 'Net gain' : 'Net loss'
})
const cards = computed(() =>
  [
    {
      key: 'net',
      label: netLabel.value,
      icon: (props.net ?? 0) >= 0 ? BanknoteArrowUp : BanknoteArrowDown,
      amount: props.net
    },
    { key: 'income', label: 'Income', icon: PiggyBank, amount: props.income },
    { key: 'spending', label: 'Spending', icon: Wallet, amount: props.spent }
  ].filter(({ amount }) => amount !== undefined && (amount || !props.hideEmpty || props.loading))
)

const screen = useBreakpoints({ ...breakpointsTailwind, phone: 375 })
const isSmall = screen.greaterOrEqual('sm')
const isPhone = screen.greaterOrEqual('phone')
// Cents are left out of all three cards where the longest amount would not fit with them.
const precision = computed(() => {
  if (props.net === undefined || isSmall.value) return 2
  const longest = Math.max(...cards.value.map(({ amount }) => Math.abs(amount ?? 0)))
  return isPhone.value && longest < 9999.995 ? 2 : 0
})
</script>

<template>
  <dl
    class="grid gap-2"
    :class="net === undefined ? 'grid-cols-2' : 'grid-cols-3'"
    :aria-busy="loading"
  >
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
        <template v-else>
          {{ formatBalance(card.amount, true, precision)
          }}<span v-if="perMonth" class="text-xs font-medium sm:text-sm">/mo</span>
        </template>
      </dd>
    </Card>
  </dl>
</template>
