<script setup lang="ts">
import { Check, X } from 'lucide-vue-next'

import { Button } from '@/components/ui/button'

/** Save and Cancel for something edited where it is shown. */
defineProps<{ saving?: boolean }>()
const emit = defineEmits<{ save: []; cancel: [] }>()
</script>

<template>
  <div class="flex gap-2">
    <Button size="sm" :disabled="saving" @click="emit('save')">
      <Check :size="16" class="mr-1" /> Save
    </Button>
    <Button variant="outline" size="sm" :disabled="saving" @click="emit('cancel')">
      <X :size="16" class="mr-1" /> Cancel
    </Button>
  </div>
</template>
