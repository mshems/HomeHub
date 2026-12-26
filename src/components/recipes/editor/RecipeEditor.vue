<script setup lang="ts">
import { CookingPot, ImageIcon, Link2Icon, LoaderCircle, Tag } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref } from 'vue'

import StatusMessage from '@/components/layout/StatusMessage.vue'
import RecipeTextEditor from '@/components/recipes/editor/RecipeTextEditor.vue'
import Button from '@/components/ui/button/Button.vue'
import { Card, CardHeader, CardContent } from '@/components/ui/card/'
import { InputWithIcon } from '@/components/ui/input'
import Label from '@/components/ui/label/Label.vue'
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
  emitRecipe(data.value)
}

const emitRecipe = (recipe: IRecipe) => {
  emit('save', recipe)
}
</script>
<template>
  <div class="flex flex-col gap-5">
    <Card class="">
      <CardHeader>
        <h1 class="font-title flex items-center gap-3 text-2xl font-semibold">
          <CookingPot class="h-8 w-8" />
          {{ updating ? 'Edit' : 'New' }} Recipe
        </h1>
      </CardHeader>
      <CardContent>
        <p v-if="error" role="alert" class="text-negative-typography mb-3">{{ error }}</p>
        <StatusMessage v-if="loading" kind="loading">Loading recipe...</StatusMessage>
        <form v-else @submit.prevent="onSave" class="space-y-5">
          <div class="flex flex-col space-y-2">
            <Label for="name">Title</Label>
            <InputWithIcon id="name" v-model="data.title" required>
              <Tag class="h-4 w-4" />
            </InputWithIcon>
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="link">Link</Label>
            <InputWithIcon id="link" v-model="data.link">
              <Link2Icon class="h-4 w-4" />
            </InputWithIcon>
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="image">Image</Label>
            <InputWithIcon id="image" v-model="data.image">
              <ImageIcon class="h-4 w-4" />
            </InputWithIcon>
          </div>

          <div class="flex w-full flex-col space-y-2">
            <Label for="recipe">Recipe</Label>
            <RecipeTextEditor id="recipe" v-model="data.body" />
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="notes">Notes</Label>
            <Textarea id="notes" v-model="data.notes" class="font-mono" />
          </div>

          <div class="flex flex-col space-y-2">
            <Label for="tags">Tags</Label>
            <TagSelect v-model="data.tags" :suggestions="knownTags" placeholder="Add a tag..." />
          </div>

          <div class="flex justify-between gap-3 pt-5">
            <Button type="button" variant="ghost" @click="() => emit('cancel')">Cancel</Button>
            <Button type="submit" variant="primary" :disabled="saving">
              <LoaderCircle v-if="saving" class="mr-2 h-4 w-4 animate-spin" />
              Save
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
