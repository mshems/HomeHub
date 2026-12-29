<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose
} from '@/components/ui/dialog'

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
    <DialogContent class="max-w-[300px] rounded-md border-none sm:max-w-[425px]">
      <DialogHeader>
        <DialogTitle class="flex flex-row items-center pb-3 tracking-wide">
          <Trash2 :size="24" class="text-destructive mr-3" />
          <div>
            {{ title }}
          </div>
        </DialogTitle>
        <DialogDescription class="font-serif">
          {{ message }}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter class="gap-3">
        <DialogClose as-child>
          <Button type="button" variant="ghost">Cancel</Button>
        </DialogClose>
        <DialogClose as-child>
          <Button type="button" variant="destructive" @click="() => emit('delete')">
            {{ action }}
          </Button>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
