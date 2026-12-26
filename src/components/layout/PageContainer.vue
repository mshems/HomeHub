<script setup lang="ts">
defineProps<{ wide?: boolean }>()
</script>

<template>
  <div
    class="container flex flex-col gap-4 px-4 py-6 sm:px-8"
    :class="wide ? 'max-w-[1200px]' : 'max-w-[800px]'"
  >
    <slot />
  </div>
</template>
