<script setup lang="ts">
import { LoaderCircle } from 'lucide-vue-next'

import { Button } from '@/components/ui/button'

defineProps<{ pending?: boolean; disabled?: boolean }>()
</script>

<template>
  <Button type="submit" variant="primary" :disabled="pending || disabled">
    <LoaderCircle v-if="pending" class="mr-2 h-4 w-4 animate-spin" />
    <slot>Save</slot>
  </Button>
</template>
