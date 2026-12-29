<script setup lang="ts">
import { unref, type MaybeRef } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import { SkeletonText } from '@/components/ui/skeleton'
import { formatBalance } from '@/lib/balance'
import { cn } from '@/lib/utils'
import { useBalanceVariants } from '@/lib/variants'

defineProps<{
  balance: MaybeRef<number>
  showNegative?: boolean
  loading?: boolean
}>()
</script>

<template>
  <Card
    :class="cn(useBalanceVariants({ amount: loading ? 0 : unref(balance), text: true, bg: true }))"
  >
    <CardContent class="font-title flex flex-row items-center gap-3 px-5 py-3">
      <slot></slot>
      <div class="text-right font-medium" :aria-busy="loading">
        <SkeletonText v-if="loading" class="w-20" />
        <template v-else>
          {{ formatBalance(unref(balance), !showNegative) }}<slot name="append"></slot>
        </template>
      </div>
    </CardContent>
  </Card>
</template>
