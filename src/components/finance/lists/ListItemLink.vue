<script setup lang="ts">
import CategoryIconLink from './CategoryIconLink.vue'
import type { LocationQueryRaw, RouteLocationRaw } from 'vue-router'

/** Links a list item to its page, and the category icon in it to the category's. */
defineProps<{ to: RouteLocationRaw; category: string; categoryQuery?: LocationQueryRaw }>()
</script>

<template>
  <div class="relative">
    <RouterLink
      :to="to"
      class="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
    >
      <slot />
    </RouterLink>
    <CategoryIconLink :category="category" :query="categoryQuery" />
  </div>
</template>
