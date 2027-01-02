<script setup lang="ts">
import { ImagePlus, Pencil } from 'lucide-vue-next'
import { ref, watch } from 'vue'

/** A recipe's photo as a button to change it, or to add one. */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
const image = defineModel<string>('image', { default: '' })
const failed = defineModel<boolean>('failed', { required: true })

const src = ref('')
watch(
  image,
  (value) => {
    failed.value = false
    src.value = value?.trim() ?? ''
  },
  { immediate: true }
)
</script>

<template>
  <button
    type="button"
    class="bg-accent text-accent-foreground focus-visible:ring-ring relative flex aspect-square items-center justify-center overflow-hidden rounded-md focus-visible:ring-[3px] focus-visible:outline-hidden"
    :aria-label="src ? 'Change photo' : 'Add photo'"
    :aria-expanded="open"
    @click="emit('toggle')"
  >
    <template v-if="src && !failed">
      <img :src="src" alt="" class="size-full object-cover" @error="failed = true" />
      <span
        class="bg-card text-card-foreground absolute right-1 bottom-1 flex size-6.5 items-center justify-center rounded-full"
      >
        <Pencil :size="14" />
      </span>
    </template>
    <span v-else class="flex flex-col items-center gap-1 text-xs font-medium">
      <ImagePlus :size="22" /> Add photo
    </span>
  </button>
</template>
