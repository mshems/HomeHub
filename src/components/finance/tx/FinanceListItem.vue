<script setup lang="ts">
import { StickyNote } from 'lucide-vue-next'
import { computed } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { SkeletonText } from '@/components/ui/skeleton'
import { useUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

/** What transactions and recurrences share in a list. The slot is the line under the name. */
const props = defineProps<{ transaction: ITransaction; variant?: 'default' | 'pending' }>()

const user = useUser(props.transaction.paid_by)
const { pending: userPending } = user
const income = computed(() => balanceType(props.transaction.amount) === 'credit')
</script>

<template>
  <Card :hoverable="true" :variant="variant">
    <CardContent class="flex flex-row justify-between p-3 font-sans">
      <div class="flex flex-row items-center gap-3">
        <CategoryTile :category="transaction.category" />
        <div>
          <div>{{ transaction.name }}</div>
          <div class="text-muted-foreground flex items-center font-serif text-sm">
            <slot />
            <StickyNote v-if="transaction.notes" class="ml-2" :size="14" />
          </div>
        </div>
      </div>
      <div class="text-right">
        <div :class="['font-medium', income && 'text-positive-typography']">
          {{ formatBalance(transaction.amount, true) }}
        </div>
        <div class="ellipsis text-muted-foreground font-serif text-sm">
          <SkeletonText v-if="userPending" class="w-10" />
          <template v-else>{{ user?.name }}</template>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
