<script setup lang="ts" generic="T extends string">
/** Buttons in one row, of which exactly one is selected. */
defineProps<{
  label: string
  options: { value: T; label: string; count?: number }[]
}>()
const selected = defineModel<T>({ required: true })
</script>

<template>
  <div class="bg-card flex gap-1 rounded-lg p-1" role="group" :aria-label="label">
    <!-- Smaller text on phones, so that four options fit. -->
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="focus-visible:ring-ring h-8 grow rounded-md px-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-hidden sm:px-3 sm:text-sm"
      :class="
        selected === option.value
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground'
      "
      :aria-pressed="selected === option.value"
      @click="selected = option.value"
    >
      {{ option.label }}
      <span v-if="option.count !== undefined" class="ml-1 tabular-nums">{{ option.count }}</span>
    </button>
  </div>
</template>
