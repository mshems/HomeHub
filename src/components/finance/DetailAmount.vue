<script setup lang="ts">
import type { TransactionType } from '@/lib/models'

defineProps<{ type: TransactionType; caption?: string }>()
</script>

<!-- As in the lists, only income is colored. -->
<template>
  <div class="font-title">
    <p class="text-muted-foreground pb-2 font-serif text-sm first-letter:uppercase">
      {{ caption }}
    </p>
    <p
      class="text-3xl font-semibold tabular-nums"
      :class="type === 'credit' && 'text-positive-typography'"
    >
      <slot />
    </p>
  </div>
</template>
