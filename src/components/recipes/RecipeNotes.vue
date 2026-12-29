<script setup lang="ts">
import { Check, X } from 'lucide-vue-next'
import { nextTick, ref, useTemplateRef } from 'vue'

import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/composables/auth'
import { useRecipes } from '@/composables/recipes'
import type { IRecipe } from '@/lib/models'

const props = defineProps<{ recipe: IRecipe }>()

const { update } = useRecipes()
const { authorized } = useAuth()

const editing = ref(false)
const draft = ref('')
const saving = ref(false)
const error = ref('')
const input = useTemplateRef<InstanceType<typeof Textarea>>('input')

const startEditing = async () => {
  draft.value = props.recipe.notes || ''
  error.value = ''
  editing.value = true
  await nextTick()
  input.value?.$el.focus()
}

const save = async () => {
  saving.value = true
  error.value = ''
  try {
    await update(props.recipe.id, { ...props.recipe, notes: draft.value.trim() })
    editing.value = false
  } catch (reason) {
    console.error('Failed to update notes:', reason)
    error.value = 'Unable to save notes'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="bg-muted rounded-md p-4 sm:p-5">
    <h2 class="font-title pb-1 font-semibold">Notes</h2>
    <div v-if="editing && authorized" class="space-y-3">
      <Textarea
        ref="input"
        v-model="draft"
        aria-label="Notes"
        class="font-serif"
        @keydown.esc="editing = false"
      />
      <p v-if="error" role="alert" class="text-negative-typography text-sm">{{ error }}</p>
      <div class="flex gap-2">
        <Button size="sm" :disabled="saving" @click="save">
          <Check :size="16" class="mr-1" /> Save
        </Button>
        <Button variant="outline" size="sm" :disabled="saving" @click="editing = false">
          <X :size="16" class="mr-1" /> Cancel
        </Button>
      </div>
    </div>
    <button
      v-else-if="authorized"
      type="button"
      title="Edit notes"
      class="text-muted-foreground hover:text-foreground focus-visible:ring-ring block min-h-10 w-full rounded-sm text-left font-serif text-sm whitespace-pre-line focus-visible:ring-2 focus-visible:outline-hidden"
      @click="startEditing"
    >
      {{ recipe.notes || 'Tap to add notes' }}
    </button>
    <p v-else class="text-muted-foreground font-serif text-sm whitespace-pre-line">
      {{ recipe.notes || 'No notes' }}
    </p>
  </div>
</template>
