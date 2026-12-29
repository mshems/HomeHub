<script setup lang="ts">
import type { Component } from 'vue'

import SubmitButton from '@/components/form/SubmitButton.vue'
import StatusMessage from '@/components/layout/StatusMessage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

/** A page's form, with its title above the fields and Cancel and Save below them. */
defineProps<{
  title: string
  icon: Component
  error?: string
  /** Shown in place of the form while what it edits is loading. */
  loading?: string | false
  saving?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ submit: []; cancel: [] }>()
</script>

<template>
  <Card>
    <CardHeader>
      <h1 class="font-title flex items-center gap-3 text-2xl font-semibold">
        <component :is="icon" class="h-8 w-8" />
        {{ title }}
      </h1>
      <slot name="description" />
    </CardHeader>
    <CardContent>
      <p v-if="error" role="alert" class="text-negative-typography mb-3">{{ error }}</p>
      <StatusMessage v-if="loading" kind="loading">{{ loading }}</StatusMessage>
      <form v-else class="space-y-5" @submit.prevent="emit('submit')">
        <slot />
        <div class="flex justify-between gap-3 pt-5">
          <Button type="button" variant="ghost" @click="emit('cancel')">Cancel</Button>
          <SubmitButton :pending="saving" :disabled="disabled" />
        </div>
      </form>
    </CardContent>
  </Card>
</template>
