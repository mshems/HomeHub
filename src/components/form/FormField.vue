<script setup lang="ts">
import { Label } from '@/components/ui/label'

/** `for` is the ID of the control in the slot. */
defineProps<{ label: string; for?: string }>()
</script>

<template>
  <div class="flex flex-col space-y-2">
    <Label :for="$props.for">{{ label }}</Label>
    <slot />
  </div>
</template>
