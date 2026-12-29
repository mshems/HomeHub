<script setup lang="ts">
import type { HTMLAttributes } from 'vue'

import CategoryTile from '@/components/ui/icon/CategoryTile.vue'

/** A category's tile, or without one a tile in the same style for the slot, colored by `color`. */
defineProps<{ category?: string; color?: HTMLAttributes['class'] }>()
</script>

<template>
  <CategoryTile v-if="category" :category="category" class="size-6 rounded-md sm:size-7" />
  <span
    v-else
    class="grid size-6 shrink-0 place-items-center rounded-md bg-current/10 sm:size-7 *:[svg]:size-1/2"
    :class="color ?? 'text-muted-foreground'"
  >
    <slot><span class="size-2.5 rounded-full bg-current" /></slot>
  </span>
</template>
