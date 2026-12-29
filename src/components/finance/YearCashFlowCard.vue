<script setup lang="ts">
import { DateTime } from 'luxon'
import { computed } from 'vue'

import WidgetCard from '@/components/widgets/WidgetCard.vue'
import { formatBalance } from '@/lib/balance'
import { getPeriodTotals } from '@/lib/financeSummary'
import type { ITransaction } from '@/lib/models'
import { balanceTextVariants } from '@/lib/variants'

const props = withDefaults(defineProps<{ transactions: ITransaction[]; today?: DateTime }>(), {
  today: () => DateTime.now()
})

const totals = computed(() =>
  getPeriodTotals(props.transactions, props.today.startOf('year'), props.today.endOf('month'))
)
const savedShare = computed(() =>
  totals.value.income > 0 ? Math.round((totals.value.net / totals.value.income) * 100) : undefined
)

const money = (amount: number) => formatBalance(amount, true, 0)
</script>

<template>
  <WidgetCard :title="`${today.year} so far`" :to="{ name: 'transaction-metrics' }">
    <dl class="flex flex-wrap justify-between gap-3">
      <div>
        <dt class="text-muted-foreground text-sm">Income</dt>
        <dd class="font-title text-lg font-semibold tabular-nums">{{ money(totals.income) }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-sm">Spent</dt>
        <dd class="font-title text-lg font-semibold tabular-nums">{{ money(totals.spent) }}</dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-sm">
          {{ totals.net < 0 ? 'Shortfall' : 'Saved' }}
          <template v-if="savedShare !== undefined && savedShare > 0">· {{ savedShare }}%</template>
        </dt>
        <dd
          class="font-title text-lg font-semibold tabular-nums"
          :class="balanceTextVariants({ variant: totals.net < 0 ? 'debit' : 'credit' })"
        >
          {{ money(totals.net) }}
        </dd>
      </div>
    </dl>
  </WidgetCard>
</template>
