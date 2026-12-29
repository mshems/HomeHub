<script setup lang="ts">
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
</script>

<!-- Laid out like TransactionRow. -->
<template>
  <div class="flex min-h-12 items-center gap-3">
    <Skeleton class="size-10 shrink-0 rounded-lg" />
    <span class="min-w-0 grow">
      <span class="block"><SkeletonText class="w-32" /></span>
      <span class="block font-serif text-sm"><SkeletonText class="w-20" /></span>
    </span>
    <span class="shrink-0 text-right">
      <span class="block"><SkeletonText class="w-16" /></span>
      <span class="block font-serif text-sm"><SkeletonText class="w-10" /></span>
    </span>
  </div>
</template>
