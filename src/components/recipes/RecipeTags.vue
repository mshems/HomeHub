<script setup lang="ts">
import TagList from './TagList.vue'
import { Tag } from 'lucide-vue-next'
import { ref } from 'vue'

import InlineEditActions from '@/components/form/InlineEditActions.vue'
import { Button } from '@/components/ui/button'
import { TagSelect } from '@/components/ui/tag-select'
import { useAuth } from '@/composables/auth'
import { useKnownTags, useRecipes } from '@/composables/recipes'
import type { IRecipe } from '@/lib/models'

/** A recipe's tags, edited in place. */
const props = defineProps<{ recipe: IRecipe }>()

const { setTags } = useRecipes()
const { authorized } = useAuth()

const editing = ref(false)
const knownTags = useKnownTags(editing)
const draft = ref<string[]>([])

const startEditing = () => {
  draft.value = [...(props.recipe.tags || [])]
  editing.value = true
}

const save = async () => {
  try {
    await setTags(props.recipe.id, draft.value)
    editing.value = false
  } catch (error) {
    console.error('Failed to update tags:', error)
  }
}
</script>

<template>
  <div v-if="editing && authorized" class="space-y-3">
    <TagSelect v-model="draft" :suggestions="knownTags" placeholder="Add a tag..." />
    <InlineEditActions @save="save" @cancel="editing = false" />
  </div>
  <button
    v-else-if="authorized && recipe.tags?.length"
    type="button"
    title="Edit tags"
    class="focus-visible:ring-ring self-start rounded-sm focus-visible:ring-2 focus-visible:outline-hidden"
    @click="startEditing"
  >
    <TagList :tags="recipe.tags" badge-class="hover:bg-secondary-focus cursor-pointer" />
    <span class="sr-only">Edit tags</span>
  </button>
  <Button
    v-else-if="authorized"
    variant="outline"
    size="sm"
    class="text-muted-foreground self-start"
    @click="startEditing"
  >
    <Tag :size="16" class="mr-1" /> Add tags
  </Button>
  <TagList v-else-if="recipe.tags?.length" :tags="recipe.tags" />
</template>
