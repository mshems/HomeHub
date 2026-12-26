<script setup lang="ts">
import { DateTime } from 'luxon'

import PageContainer from '@/components/layout/PageContainer.vue'
import PageHeader from '@/components/layout/PageHeader.vue'
import FinanceWidget from '@/components/widgets/FinanceWidget.vue'
import MealPrepWidget from '@/components/widgets/MealPrepWidget.vue'
import RecipesWidget from '@/components/widgets/RecipesWidget.vue'

const today = DateTime.now().toFormat('cccc, LLLL d')
</script>

<template>
  <PageContainer>
    <PageHeader title="Home" :subtitle="today" />
    <FinanceWidget />
    <div class="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
      <MealPrepWidget />
      <RecipesWidget />
    </div>
  </PageContainer>
</template>
