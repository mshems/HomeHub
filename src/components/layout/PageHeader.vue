<script setup lang="ts">
defineProps<{ title: string; shortTitle?: string; subtitle?: string }>()
</script>

<template>
  <!-- The minimum height matches the controls, so headers with and without them line up. -->
  <div class="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
    <div class="min-w-0">
      <h1
        class="font-title text-2xl font-semibold capitalize min-[360px]:text-3xl sm:text-4xl"
        :class="$slots['before-title'] && 'flex items-center gap-3'"
      >
        <slot name="before-title" />
        <template v-if="shortTitle">
          <span class="sm:hidden">{{ shortTitle }}</span>
          <span class="hidden sm:inline">{{ title }}</span>
        </template>
        <template v-else>{{ title }}</template>
        <slot name="after-title" />
      </h1>
      <p v-if="subtitle" class="font-title text-muted-foreground text-lg font-semibold">
        {{ subtitle }}
      </p>
    </div>
    <div v-if="$slots.default" class="ml-auto flex items-center gap-2">
      <slot />
    </div>
  </div>
</template>
