<script setup lang="ts">
import { CookingPot, Link2Icon } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { computed, ref, useTemplateRef } from 'vue'

import FormCard from '@/components/form/FormCard.vue'
import FormField from '@/components/form/FormField.vue'
import RecipePhoto from '@/components/recipes/editor/RecipePhoto.vue'
import RecipeTextEditor from '@/components/recipes/editor/RecipeTextEditor.vue'
import RecipeTextToolbar from '@/components/recipes/editor/RecipeTextToolbar.vue'
import { Button } from '@/components/ui/button'
import { Input, InputWithIcon } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TagSelect } from '@/components/ui/tag-select'
import { Textarea } from '@/components/ui/textarea'
import { useRecipe } from '@/composables/recipes'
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

const text = useTemplateRef<InstanceType<typeof RecipeTextEditor>>('text')
const photoOpen = ref(false)
const photoFailed = ref(false)

const updating = computed(() => !!props.recipeId)
const loading = ref(updating.value)
const loadError = ref('')
if (updating.value) {
  const recipe = useRecipe(props.recipeId as string)
  recipe.promise.value
    .then((res) => {
      if (!res) throw new Error('Recipe not found')
      data.value = {
        ...res,
        tags: res.tags || []
      }
      loadedState.value = JSON.stringify(data.value)
    })
    .catch((reason) => {
      loadError.value = reason instanceof Error ? reason.message : 'Unable to load recipe'
    })
    .finally(() => {
      loading.value = false
    })
}

const onSave = () => {
  // Saving replaces the whole recipe, so never do it with a form that was not filled in from it.
  if (loading.value || loadError.value) return
  data.value.lastUpdated = DateTime.now().toSeconds()
  emit('save', data.value)
}
</script>
<template>
  <FormCard
    :title="updating ? 'Edit Recipe' : 'New Recipe'"
    :icon="CookingPot"
    :error="loadError || error"
    :loading="loading && 'Loading recipe...'"
    :skeleton="['h-20', 'h-11', 'h-80', 'h-24']"
    :saving="saving"
    :disabled="!!loadError"
    @submit="onSave"
    @cancel="emit('cancel')"
  >
    <!-- One column on phones, and the text beside everything about it on larger screens. -->
    <div
      class="grid grid-cols-[5.25rem_minmax(0,1fr)] gap-x-3.5 [grid-template-areas:'photo_title'_'photo_tags'_'address_address'_'link_link'_'body_body'_'notes_notes'] md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:grid-rows-[auto_auto_auto_auto_1fr] md:gap-x-7 md:[grid-template-areas:'title_photo'_'link_photo'_'body_address'_'body_tags'_'body_notes']"
    >
      <RecipePhoto
        v-model:image="data.image"
        v-model:failed="photoFailed"
        :open="photoOpen"
        class="w-full self-start [grid-area:photo] md:w-28"
        @toggle="photoOpen = !photoOpen"
      />
      <Textarea
        id="name"
        v-model="data.title"
        rows="1"
        aria-label="Title"
        placeholder="Recipe name"
        class="font-title min-h-0 resize-none self-end border-transparent bg-transparent px-1 py-0.5 text-xl font-bold shadow-none [grid-area:title] sm:text-2xl md:text-3xl"
        required
        @keydown.enter.prevent
      />
      <div class="flex min-w-0 flex-col px-1 [grid-area:tags] md:mt-5 md:gap-2 md:px-0">
        <Label class="max-md:sr-only">Tags</Label>
        <TagSelect v-model="data.tags" :suggestions="knownTags" placeholder="Add a tag" plain />
      </div>
      <div
        v-if="photoOpen"
        class="bg-muted mt-4 flex flex-col gap-2 rounded-md p-3.5 [grid-area:address] md:mt-5"
      >
        <Label for="image">Image address</Label>
        <Input
          id="image"
          v-model="data.image"
          inputmode="url"
          autocomplete="off"
          autocapitalize="off"
          placeholder="Paste a link to an image"
          @keydown.enter.prevent="photoOpen = false"
        />
        <p v-if="photoFailed" role="alert" class="text-negative-typography text-sm">
          No image found at that address.
        </p>
        <div class="flex justify-between">
          <Button
            type="button"
            variant="ghostdestructive"
            class="h-11"
            :disabled="!data.image"
            @click="data.image = ''"
          >
            Remove
          </Button>
          <Button type="button" variant="accent" class="h-11" @click="photoOpen = false">
            Done
          </Button>
        </div>
      </div>
      <div class="mt-4 [grid-area:link] md:mt-3">
        <InputWithIcon
          id="link"
          v-model="data.link"
          inputmode="url"
          autocomplete="off"
          autocapitalize="off"
          aria-label="Link"
          placeholder="Link to the original recipe"
        >
          <Link2Icon class="h-4 w-4" />
        </InputWithIcon>
      </div>
      <RecipeTextEditor ref="text" v-model="data.body" class="mt-5 min-w-0 [grid-area:body]" />
      <FormField
        label="Notes"
        for="notes"
        class="border-border mt-4 [grid-area:notes] max-md:border-t max-md:pt-4 md:mt-5"
      >
        <Textarea id="notes" v-model="data.notes" />
      </FormField>
    </div>
    <template #footer>
      <RecipeTextToolbar
        v-if="text?.editor"
        :editor="text.editor"
        class="border-border shrink-0 border-t pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden"
      />
    </template>
  </FormCard>
</template>
