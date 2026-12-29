<script setup lang="ts">
import {
  categoryColors,
  categoryIcons,
  defaultCategoryColor,
  defaultCategoryIcon
} from '@/lib/icons'

defineProps<{
  category: string
  noColor?: boolean
}>()
</script>

<template>
  <component
    :is="categoryIcons[category] ?? defaultCategoryIcon"
    :class="noColor ? '' : (categoryColors[category] ?? defaultCategoryColor)"
  />
</template>
