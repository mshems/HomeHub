<script setup lang="ts">
import { Button } from '../ui/button'
import DatePicker from '../ui/date-picker/DatePicker.vue'
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogHeader,
  DialogFooter,
  DialogClose
} from '../ui/dialog'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { Plus } from 'lucide-vue-next'
import { Check } from 'lucide-vue-next'
import { DateTime } from 'luxon'
import { ref, watch } from 'vue'

import FormField from '@/components/form/FormField.vue'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxViewport
} from '@/components/ui/combobox'
import MealIcon from '@/components/ui/icon/MealIcon.vue'
import { Select, SelectTrigger, SelectContent, SelectItem } from '@/components/ui/select'
import { useRecipesList } from '@/composables/recipes'
import { mealIcons } from '@/lib/icons'
import type { IMeal, IRecipeBrief } from '@/lib/models'
import { cn } from '@/lib/utils'

const emit = defineEmits(['save'])
const props = defineProps<{
  timestamp?: number
  meal?: IMeal
}>()

const initialData = () => ({
  meal: props.meal?.meal || ('dinner' as IMeal['meal']),
  label: props.meal?.label || '',
  recipe: props.meal?.recipe || undefined,
  link: props.meal?.link || '',
  notes: props.meal?.notes || ''
})
const initialDate = () => props.timestamp || DateTime.now().toSeconds()

const date = ref<number>(initialDate())
const data = ref<any>(initialData())
const selectedRecipe = ref<IRecipeBrief | undefined>(data.value.recipe)

// Starts afresh each time, without what was saved or abandoned the time before.
const open = ref(false)
const opened = ref(false)
watch(open, (isOpen) => {
  if (!isOpen) return
  opened.value = true
  date.value = initialDate()
  data.value = initialData()
  selectedRecipe.value = data.value.recipe
})

// Only loaded once needed, as most pages with this dialog never open it.
const recipes = useRecipesList(opened)

const onSave = () => {
  emit('save', { ...data.value, recipe: data.value.recipe || '' }, date.value)
}

const selectRecipe = (recipe: IRecipeBrief) => {
  data.value.label = recipe.title
  data.value.recipe = { id: recipe.id, title: recipe.title }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <slot>
        <Button size="icon" variant="accent">
          <Plus :size="24" />
        </Button>
      </slot>
    </DialogTrigger>
    <DialogContent
      class="bg-card top-4 max-h-[calc(100dvh-2rem)] max-w-[350px] translate-y-0 overflow-y-auto rounded-md sm:top-[50%] sm:translate-y-[-50%]"
    >
      <DialogHeader>
        <DialogTitle> Plan Meal </DialogTitle>
      </DialogHeader>
      <form @submit.prevent="onSave" class="space-y-5 pt-3">
        <FormField label="Recipe" for="mealName">
          <!-- <Input :autofocus="false" id="mealName" type="text" v-model="data.label" label="Meal" /> -->

          <!-- {{ selectedRecipe }} -->
          <Combobox id="mealName" v-model="selectedRecipe" class="mt-1 w-full">
            <ComboboxAnchor class="w-full">
              <div class="relative w-full items-center">
                <ComboboxInput
                  v-model:model-value="data.label"
                  :display-value="() => data.label"
                  placeholder="Select recipe..."
                />
              </div>
            </ComboboxAnchor>
            <ComboboxList class="w-full" align="start">
              <ComboboxViewport>
                <ComboboxGroup>
                  <ComboboxItem
                    v-for="recipe in recipes"
                    :key="recipe.title"
                    :value="{ id: recipe.id, title: recipe.title }"
                    @select="() => selectRecipe(recipe)"
                  >
                    {{ recipe.title }}

                    <ComboboxItemIndicator>
                      <Check :class="cn('ml-auto h-4 w-4')" />
                    </ComboboxItemIndicator>
                  </ComboboxItem>
                </ComboboxGroup>
              </ComboboxViewport>
            </ComboboxList>
          </Combobox>
        </FormField>
        <FormField label="Meal" for="meal">
          <Select id="meal" v-model="data.meal" required>
            <SelectTrigger class="mb-0">
              <template v-if="data.meal">
                <div class="flex items-center gap-5">
                  <MealIcon :meal="data.meal" class="text-foreground size-5" />
                  <span class="capitalize">{{ data.meal }}</span>
                </div>
              </template>
              <span class="text-muted-foreground" v-else>Select meal</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="m in Object.keys(mealIcons)" :key="m" :value="m">
                <div class="text-foreground flex items-center gap-5">
                  <MealIcon :meal="m" class="text-foreground size-5" />
                  <span class="capitalize">{{ m }}</span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Date">
          <DatePicker v-model:timestamp="date" />
        </FormField>

        <FormField label="Link" for="link">
          <Input id="link" v-model="data.link" :disabled="!!selectedRecipe" />
        </FormField>

        <FormField label="Notes" for="notes">
          <Textarea id="notes" v-model="data.notes" />
        </FormField>

        <DialogFooter class="gap-3">
          <DialogClose as-child>
            <Button type="button" variant="ghost">Cancel</Button>
          </DialogClose>
          <DialogClose as-child>
            <Button type="submit" :disabled="!data.label">Save</Button>
          </DialogClose>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
