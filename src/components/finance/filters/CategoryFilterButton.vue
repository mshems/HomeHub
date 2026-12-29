<script setup lang="ts">
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { categoryFills, defaultCategoryFill } from '@/lib/icons'
import type { ICategory } from '@/lib/models'

defineProps<{
  category: ICategory
  selected: boolean
}>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<!-- Filled with the category's color once selected. Until then only the icon has it. -->
<template>
  <button
    type="button"
    class="focus-visible:ring-ring flex h-10 min-w-0 items-center gap-2 rounded-md px-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-hidden"
    :class="
      selected
        ? ['dark:text-background text-white', categoryFills[category.id] ?? defaultCategoryFill]
        : 'bg-card text-card-foreground hover:bg-card-focus'
    "
    :aria-pressed="selected"
    @click="emit('toggle')"
  >
    <CategoryIcon
      :category="category.id"
      :noColor="selected"
      class="size-4.5 shrink-0"
      aria-hidden="true"
    />
    <span class="truncate capitalize">{{ category.name }}</span>
  </button>
</template>
