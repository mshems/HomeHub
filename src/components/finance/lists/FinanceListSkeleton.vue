<script setup lang="ts">
import type { HTMLAttributes } from 'vue'

import TransactionRowSkeleton from '@/components/finance/lists/TransactionRowSkeleton.vue'
import LoadingRegion from '@/components/layout/LoadingRegion.vue'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{ label: string; count?: number; class?: HTMLAttributes['class'] }>(),
  { count: 8, class: undefined }
)
</script>

<!-- Rows padded like FinanceListItem's. -->
<template>
  <LoadingRegion :label="label" :class="cn('flex flex-col gap-1', props.class)">
    <div v-for="row in count" :key="row" class="p-3 font-sans">
      <TransactionRowSkeleton />
    </div>
  </LoadingRegion>
</template>
