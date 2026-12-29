<script setup lang="ts">
import { computed } from 'vue'

/** A small bar for each month in the text color, the last one standing out. */
const props = defineProps<{ totals: number[]; label: string }>()

const maximum = computed(() => Math.max(...props.totals, 1))
</script>

<template>
  <div class="flex h-8 shrink-0 items-end gap-0.5" role="img" :aria-label="label">
    <span
      v-for="(total, index) in totals"
      :key="index"
      class="min-h-px w-1.5 rounded-t-xs bg-current sm:w-2"
      :class="index < totals.length - 1 && 'opacity-40'"
      :style="{ height: `${(total / maximum) * 100}%` }"
    />
  </div>
</template>
