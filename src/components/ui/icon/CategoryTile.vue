<script setup lang="ts">
import CategoryIcon from './CategoryIcon.vue'
import type { HTMLAttributes } from 'vue'

import { categoryColors, defaultCategoryColor } from '@/lib/icons'
import { cn } from '@/lib/utils'

const props = defineProps<{ category: string; class?: HTMLAttributes['class'] }>()
</script>

<!-- A category's icon on a square tinted with its color. -->
<template>
  <span
    :class="
      cn(
        'grid size-10 shrink-0 place-items-center rounded-lg bg-current/10',
        categoryColors[category] ?? defaultCategoryColor,
        props.class
      )
    "
  >
    <CategoryIcon :category="category" class="size-1/2" />
  </span>
</template>
