<script setup lang="ts">
import DialogContent from './DialogContent.vue'
import DialogDescription from './DialogDescription.vue'
import DialogFooter from './DialogFooter.vue'
import DialogHeader from './DialogHeader.vue'
import DialogTitle from './DialogTitle.vue'

/** The inside of a dialog that asks a question, with the answers in `actions`. */
defineProps<{ title: string; message: string }>()
</script>

<template>
  <DialogContent class="max-w-[300px] rounded-md border-none sm:max-w-[425px]">
    <DialogHeader>
      <DialogTitle
        class="pb-3 tracking-wide"
        :class="$slots.icon && 'flex flex-row items-center gap-3'"
      >
        <slot name="icon" />
        {{ title }}
      </DialogTitle>
      <DialogDescription class="font-serif">{{ message }}</DialogDescription>
    </DialogHeader>
    <slot />
    <DialogFooter class="gap-3"><slot name="actions" /></DialogFooter>
  </DialogContent>
</template>
