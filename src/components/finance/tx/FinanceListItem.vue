<script setup lang="ts">
import { StickyNote } from 'lucide-vue-next'
import { computed } from 'vue'

import { Card, CardContent } from '@/components/ui/card'
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { getCategory } from '@/composables/categories'
import { getUser } from '@/composables/users'
import { balanceType, formatBalance } from '@/lib/balance'
import type { ITransaction } from '@/lib/models'

/** What transactions and recurrences share in a list. The slot is the line under the name. */
const props = defineProps<{ transaction: ITransaction; variant?: 'default' | 'pending' }>()

const user = getUser(props.transaction.paid_by)
const category = getCategory(props.transaction.category)
const income = computed(() => balanceType(props.transaction.amount) === 'credit')
</script>

<template>
  <Card :hoverable="true" :variant="variant">
    <CardContent class="flex flex-row justify-between p-3 font-sans">
      <div class="flex flex-row items-center gap-3">
        <CategoryTile v-if="category" :category="category.id" />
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
          {{ user?.name }}
        </div>
      </div>
    </CardContent>
  </Card>
</template>
