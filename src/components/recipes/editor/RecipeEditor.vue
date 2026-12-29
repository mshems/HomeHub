<script setup lang="ts">
import { CookingPot, ImageIcon, Link2Icon, Tag } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import FormCard from '@/components/form/FormCard.vue'
import FormField from '@/components/form/FormField.vue'
import RecipeTextEditor from '@/components/recipes/editor/RecipeTextEditor.vue'
import { InputWithIcon } from '@/components/ui/input'
import { TagSelect } from '@/components/ui/tag-select'
import { Textarea } from '@/components/ui/textarea'
import { getRecipe } from '@/composables/recipes'
import type { IRecipe } from '@/lib/models'

const emit = defineEmits(['cancel', 'save'])
const props = defineProps({
  recipeId: {
    type: String,
    required: false
  },
  knownTags: {
    type: Array as () => string[],
    required: false,
    default: () => []
  },
  saving: Boolean,
  error: String
})

const data = ref({
  title: '',
  image: '',
  link: '',
  favorite: false,
  body: '',
  notes: '',
  tags: [] as string[]
} as IRecipe)

const loadedState = ref(JSON.stringify(data.value))
const dirty = computed(() => JSON.stringify(data.value) !== loadedState.value)
defineExpose({ dirty })

const updating = computed(() => !!props.recipeId)
const loading = ref(updating.value)
if (updating.value) {
  const recipe = getRecipe(props.recipeId as string)
  recipe.promise.value
    .then((res) => {
      if (res) {
        data.value = {
          ...res,
          tags: res.tags || []
        }
        loadedState.value = JSON.stringify(data.value)
      }
    })
    .finally(() => {
      loading.value = false
    })
}

const onSave = () => {
  data.value.lastUpdated = DateTime.now().toSeconds()
  emit('save', data.value)
}
</script>
<template>
  <FormCard
    :title="updating ? 'Edit Recipe' : 'New Recipe'"
    :icon="CookingPot"
    :error="error"
    :loading="loading && 'Loading recipe...'"
    :skeleton="['h-11', 'h-11', 'h-11', 'h-80', 'h-24', 'h-11']"
    :saving="saving"
    @submit="onSave"
    @cancel="emit('cancel')"
  >
    <FormField label="Title" for="name">
      <InputWithIcon id="name" v-model="data.title" required>
        <Tag class="h-4 w-4" />
      </InputWithIcon>
    </FormField>
    <FormField label="Link" for="link">
      <InputWithIcon id="link" v-model="data.link">
        <Link2Icon class="h-4 w-4" />
      </InputWithIcon>
    </FormField>
    <FormField label="Image" for="image">
      <InputWithIcon id="image" v-model="data.image">
        <ImageIcon class="h-4 w-4" />
      </InputWithIcon>
    </FormField>
    <FormField label="Recipe" for="recipe">
      <RecipeTextEditor id="recipe" v-model="data.body" />
    </FormField>
    <FormField label="Notes" for="notes">
      <Textarea id="notes" v-model="data.notes" class="font-mono" />
    </FormField>
    <FormField label="Tags" for="tags">
      <TagSelect v-model="data.tags" :suggestions="knownTags" placeholder="Add a tag..." />
    </FormField>
  </FormCard>
</template>
