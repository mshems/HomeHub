<script setup lang="ts">
// Percentage across the positioned parent at which to anchor the tooltip.
defineProps<{ position: number }>()
</script>

<template>
  <!-- Anchoring and shifting by the same percentage keeps the tooltip within its parent. -->
  <div
    role="tooltip"
    class="bg-popover text-popover-foreground pointer-events-none absolute top-full z-10 mt-2 w-max rounded-md border px-3 py-2 text-sm shadow-md"
    :style="{ left: `${position}%`, transform: `translateX(-${position}%)` }"
  >
    <slot />
  </div>
</template>
