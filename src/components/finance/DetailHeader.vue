<script setup lang="ts">
import CategoryTile from '@/components/ui/icon/CategoryTile.vue'

defineProps<{ title: string; categoryId?: string }>()
</script>

<!-- A transaction's name as the page title, shown as it was typed. -->
<template>
  <div class="flex min-h-10 items-center gap-3">
    <CategoryTile v-if="categoryId" :category="categoryId" />
    <h1 class="font-title min-w-0 text-2xl font-semibold break-words sm:text-3xl">
      {{ title }}
    </h1>
  </div>
</template>
