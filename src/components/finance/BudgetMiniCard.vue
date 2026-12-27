<script setup lang="ts">
import { computed } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import { formatBalance } from '@/lib/balance'
import { getBudgetVariant, monthlyBudget } from '@/lib/monthlySpending'
import { balanceTextVariants } from '@/lib/variants'

const props = defineProps<{
  spent: number
  maximum?: number
}>()

const variant = computed(() => getBudgetVariant(props.spent))
</script>

<template>
  <Card>
    <CardContent class="font-title flex flex-row items-center gap-3 px-5 py-3">
      <!-- <PiggyBank /> -->
      <div class="font-medium">
        <span :class="balanceTextVariants({ variant })">
          {{ formatBalance(spent, true, 0) }}
        </span>
        <span class="text-muted-foreground"> spent of </span>
        {{ formatBalance(maximum || monthlyBudget, true, 0) }}
      </div>
    </CardContent>
  </Card>
</template>
