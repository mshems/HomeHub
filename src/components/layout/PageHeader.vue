<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <div class="min-w-0">
      <h1 class="font-title text-3xl font-semibold sm:text-4xl">{{ title }}</h1>
      <p v-if="subtitle" class="font-title text-muted-foreground text-lg font-semibold">
        {{ subtitle }}
      </p>
    </div>
    <div v-if="$slots.default" class="ml-auto flex items-center gap-2">
      <slot />
    </div>
  </div>
</template>
