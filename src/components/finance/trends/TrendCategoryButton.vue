<script setup lang="ts">
import TrendTile from '@/components/finance/trends/TrendTile.vue'

/** A category in the trend's legend, which picks it out of the bars. The slot is its amount.
 * `icon` replaces the category's tile. */
defineProps<{ category: { id: string; name: string }; picked: boolean }>()
const emit = defineEmits<{ pick: [] }>()
</script>

<template>
  <button
    type="button"
    class="hover:bg-foreground/5 focus-visible:ring-ring -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 rounded-md px-1.5 py-1 text-left focus-visible:ring-2 focus-visible:outline-hidden"
    :class="picked && 'bg-foreground/10 font-semibold'"
    :aria-pressed="picked"
    @click="emit('pick')"
  >
    <slot name="icon"><TrendTile :category="category.id" /></slot>
    <span class="truncate capitalize">{{ category.name }}</span>
    <span class="ml-auto tabular-nums"><slot /></span>
  </button>
</template>
