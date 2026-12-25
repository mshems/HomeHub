<script setup lang="ts">
const { getCategoriesList } = await import('@/composables/categories')

const categories = getCategoriesList()
</script>

<template>
  <div ref="containerEl" class="container flex max-w-[800px] flex-col gap-3 py-8">
    <div ref="contentEl" class="flex flex-col gap-3 overflow-hidden">
      {{ categories }}
    </div>
  </div>
</template>
