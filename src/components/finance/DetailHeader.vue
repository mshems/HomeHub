<script setup lang="ts">
import { Repeat2 } from 'lucide-vue-next'

import CategoryTile from '@/components/ui/icon/CategoryTile.vue'

// A series is labelled, to tell it apart from a single transaction.
defineProps<{ title: string; categoryId?: string; series?: boolean }>()
</script>

<!-- A transaction's name as the page title, shown as it was typed. -->
<template>
  <div class="flex min-h-10 items-center gap-3">
    <CategoryTile v-if="categoryId" :category="categoryId" />
    <div class="min-w-0">
      <h1 class="font-title min-w-0 text-2xl font-semibold break-words sm:text-3xl">
        {{ title }}
      </h1>
      <p
        v-if="series"
        class="text-muted-foreground font-regular flex items-center gap-1.5 font-serif text-sm"
      >
        <Repeat2 class="size-4" aria-hidden="true" />Recurring series
      </p>
    </div>
  </div>
</template>
