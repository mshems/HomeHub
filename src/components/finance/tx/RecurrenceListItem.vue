<script setup lang="ts">
import { StickyNote } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed } from 'vue'

import Card from '@/components/ui/card/Card.vue'
import CardContent from '@/components/ui/card/CardContent.vue'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { getCategory } from '@/composables/categories'
import { getUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import type { IRecurringTransaction } from '@/lib/models'
import { getNextOccurrenceTimestamp } from '@/lib/recurrences'

const props = defineProps<{
  transaction: IRecurringTransaction
}>()
const user = getUser(props.transaction.paid_by)
const category = getCategory(props.transaction.category)
const income = computed(() => balanceType(props.transaction.amount) === 'credit')
const next = computed(() => getNextOccurrenceTimestamp(props.transaction))
const ended = computed(
  () =>
    props.transaction.endDate !== undefined &&
    props.transaction.endDate <= DateTime.now().toSeconds()
)
</script>

<template>
  <Card :hoverable="true">
    <CardContent class="flex flex-row justify-between p-3 font-sans">
      <div class="flex flex-row items-center gap-3">
        <template v-if="category">
          <CategoryTile :category="category.id" />
        </template>
        <div>
          <div>
            {{ transaction.name }}
          </div>
          <div class="text-muted-foreground flex items-center font-sans text-sm">
            <span v-if="next !== undefined">
              Next {{ DateTime.fromSeconds(next).toLocaleString() }}
            </span>
            <span v-else-if="!ended">No upcoming date</span>
            <span
              v-if="transaction.endDate !== undefined"
              :class="{ 'ml-2': next !== undefined || !ended }"
            >
              {{ ended ? 'Ended' : 'Ends' }}
              {{ DateTime.fromSeconds(transaction.endDate).toLocaleString() }}
            </span>
            <StickyNote v-if="transaction.notes" class="text-muted-foreground ml-2" :size="14" />
          </div>
        </div>
      </div>
      <div class="text-right">
        <div class="font-medium tabular-nums" :class="income && 'text-positive-typography'">
          {{ income ? '+' : '' }}{{ formatBalance(transaction.amount, true) }}
        </div>
        <div class="ellipsis text-muted-foreground font-sans text-sm">
          {{ user?.name }}
        </div>
      </div>
    </CardContent>
  </Card>
</template>
