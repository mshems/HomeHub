<script setup lang="ts">
import CategoryIcon from '@/components/ui/icon/CategoryIcon.vue'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import type { ICategory } from '@/lib/models'

defineProps<{ categories: ICategory[] }>()
const category = defineModel<string>({ required: true })
</script>

<template>
  <Select v-model="category" required>
    <SelectTrigger>
      <div v-if="category" class="flex items-center gap-5">
        <CategoryIcon :category="category" class="size-5" />
        <span class="capitalize">{{
          categories.find(({ id }) => id === category)?.name ?? category
        }}</span>
      </div>
      <span v-else class="text-muted-foreground">Select a category</span>
    </SelectTrigger>
    <SelectContent position="popper">
      <SelectItem v-for="c in categories" :key="c.id" :value="c.id">
        <div class="flex items-center gap-5">
          <CategoryIcon :category="c.id" class="size-5" />
          <span class="capitalize">{{ c.name }}</span>
        </div>
      </SelectItem>
    </SelectContent>
  </Select>
</template>
