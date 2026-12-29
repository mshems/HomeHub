<script setup lang="ts">
import type { LocationQueryRaw } from 'vue-router'

defineProps<{ category: string; query?: LocationQueryRaw }>()
</script>

<!--
  Lies over the category icon of a list item. A sibling of the item's own link rather than a child,
  because links cannot be nested.
-->
<template>
  <RouterLink
    :to="{ name: 'category-detail', params: { id: category }, query }"
    :aria-label="`View ${category} category`"
    class="hover:bg-foreground/10 focus-visible:ring-ring absolute top-1/2 left-3 size-10 -translate-y-1/2 rounded-lg focus-visible:ring-2 focus-visible:outline-hidden"
  />
</template>
