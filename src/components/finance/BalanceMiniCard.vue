<script setup lang="ts">
import { unref, type MaybeRef } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import { balanceType, formatBalance } from '@/lib/balance'
import { balanceVariants } from '@/lib/variants'

defineProps<{
  balance: MaybeRef<number>
  showNegative?: boolean
  /** Narrower on phones, to fit in a row with other things. */
  compact?: boolean
}>()
</script>

<template>
  <Card :class="balanceVariants({ variant: balanceType(balance) })">
    <CardContent
      class="font-title flex h-full flex-row items-center py-3"
      :class="compact ? 'gap-2 px-3 sm:gap-3 sm:px-5' : 'gap-3 px-5'"
    >
      <slot></slot>
      <div class="text-right font-medium">
        {{ formatBalance(unref(balance), !showNegative) }}<slot name="append"></slot>
      </div>
    </CardContent>
  </Card>
</template>
