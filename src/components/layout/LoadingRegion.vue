<script setup lang="ts">
import type { HTMLAttributes } from 'vue'

/** Holds skeletons, which are hidden from assistive technology and announced as `label` instead. */
defineOptions({ inheritAttrs: false })
defineProps<{ label: string; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div role="status" class="relative">
    <span class="sr-only">{{ label }}</span>
    <div aria-hidden="true" :class="$props.class"><slot /></div>
  </div>
</template>
