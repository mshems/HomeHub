<script setup lang="ts">
import { Repeat2 } from 'lucide-vue-next'

import CategoryTile from '@/components/ui/icon/CategoryTile.vue'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

// A series is labelled, to tell it apart from a single transaction.
defineProps<{ title: string; categoryId?: string; series?: boolean; loading?: boolean }>()
</script>

<!-- A transaction's name as the page title, shown as it was typed. -->
<template>
  <div class="flex min-h-10 items-center gap-3">
    <Skeleton v-if="loading" class="size-10 shrink-0 rounded-lg" />
    <CategoryTile v-else-if="categoryId" :category="categoryId" />
    <div class="min-w-0">
      <h1 class="font-title min-w-0 text-2xl font-semibold break-words sm:text-3xl">
        <SkeletonText v-if="loading" class="w-48" />
        <template v-else>{{ title }}</template>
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
