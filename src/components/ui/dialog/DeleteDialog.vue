<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'

import { Button } from '@/components/ui/button'
import { ConfirmDialogContent, Dialog, DialogClose, DialogTrigger } from '@/components/ui/dialog'

const emit = defineEmits(['delete'])
const open = defineModel<boolean>('open')
withDefaults(
  defineProps<{
    title: string
    message: string
    action?: string
    /** Set when something other than a button here opens it, through `v-model:open`. */
    hideTrigger?: boolean
  }>(),
  { action: 'Delete' }
)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger v-if="!hideTrigger" as-child>
      <slot>
        <Button size="icon" variant="ghostdestructive">
          <Trash2 :size="24" />
        </Button>
      </slot>
    </DialogTrigger>
    <ConfirmDialogContent :title="title" :message="message">
      <template #icon><Trash2 :size="24" class="text-destructive shrink-0" /></template>
      <template #actions>
        <DialogClose as-child>
          <Button type="button" variant="ghost">Cancel</Button>
        </DialogClose>
        <DialogClose as-child>
          <Button type="button" variant="destructive" @click="() => emit('delete')">
            {{ action }}
          </Button>
        </DialogClose>
      </template>
    </ConfirmDialogContent>
  </Dialog>
</template>
