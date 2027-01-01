<script setup lang="ts">
import { X } from 'lucide-vue-next'
import type { Component } from 'vue'

import FormSkeleton from '@/components/form/FormSkeleton.vue'
import SubmitButton from '@/components/form/SubmitButton.vue'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useVisibleViewport } from '@/composables/visibleViewport'

/**
 * A page's form, with Cancel and Save beside its title, where they stay while the fields scroll.
 * On phones it covers the app's header. `footer` is for controls that stay above the keyboard there.
 */
defineProps<{
  title: string
  icon: Component
  error?: string
  /** Shown in place of the form while what it edits is loading. */
  loading?: string | false
  /** What stands in for the fields then: one class each, with the height of its control. */
  skeleton?: string[]
  saving?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ submit: []; cancel: [] }>()
const visibleViewport = useVisibleViewport()
</script>

<template>
  <Card
    class="max-sm:fixed max-sm:inset-x-0 max-sm:top-[var(--visible-top,0px)] max-sm:z-40 max-sm:h-[var(--visible-height,100dvh)] max-sm:rounded-none"
    :style="visibleViewport"
  >
    <form class="flex flex-col max-sm:h-full" @submit.prevent="emit('submit')">
      <div
        class="bg-card border-border sticky top-0 z-10 shrink-0 rounded-t-lg border-b px-2 py-2 sm:border-b-0 sm:px-6 sm:pt-6 sm:pb-3"
      >
        <div class="flex items-center gap-2 sm:gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="size-11 shrink-0 sm:hidden"
            aria-label="Cancel"
            @click="emit('cancel')"
          >
            <X :size="22" />
          </Button>
          <h1
            class="font-title flex min-w-0 flex-1 items-center gap-3 text-lg leading-tight font-semibold sm:text-2xl"
          >
            <component :is="icon" class="h-8 w-8 shrink-0 max-sm:hidden" />
            {{ title }}
          </h1>
          <Button type="button" variant="ghost" class="max-sm:hidden" @click="emit('cancel')">
            Cancel
          </Button>
          <SubmitButton
            class="max-sm:mr-1 max-sm:h-11 max-sm:px-5"
            :pending="saving"
            :disabled="disabled || !!loading"
          />
        </div>
        <slot name="description" />
        <p v-if="error" role="alert" class="text-negative-typography px-2 pt-2 sm:px-0">
          {{ error }}
        </p>
      </div>
      <div
        class="px-4 pt-4 pb-6 max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-y-auto max-sm:overscroll-contain sm:px-6 sm:pt-3"
      >
        <FormSkeleton v-if="loading" :label="loading" :fields="skeleton ?? []" />
        <slot v-else />
      </div>
      <slot v-if="!loading" name="footer" />
    </form>
  </Card>
</template>
