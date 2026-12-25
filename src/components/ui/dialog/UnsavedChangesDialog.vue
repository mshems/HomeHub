<script setup lang="ts">
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ answer: [leave: boolean] }>()
</script>

<template>
  <Dialog :open="open" @update:open="(value) => !value && emit('answer', false)">
    <DialogContent class="max-w-[300px] rounded-md border-none sm:max-w-[425px]">
      <DialogHeader>
        <DialogTitle class="pb-3 tracking-wide">Discard changes?</DialogTitle>
        <DialogDescription class="font-serif">
          Your unsaved changes will be lost if you leave this page.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter class="gap-3">
        <Button type="button" variant="ghost" @click="emit('answer', false)">Keep Editing</Button>
        <Button type="button" variant="destructive" @click="emit('answer', true)">Discard</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
