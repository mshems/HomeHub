<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { ConfirmDialogContent, Dialog } from '@/components/ui/dialog'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ answer: [leave: boolean] }>()
</script>

<template>
  <Dialog :open="open" @update:open="(value) => !value && emit('answer', false)">
    <ConfirmDialogContent
      title="Discard changes?"
      message="Your unsaved changes will be lost if you leave this page."
    >
      <template #actions>
        <Button type="button" variant="ghost" @click="emit('answer', false)">Keep Editing</Button>
        <Button type="button" variant="destructive" @click="emit('answer', true)">Discard</Button>
      </template>
    </ConfirmDialogContent>
  </Dialog>
</template>
