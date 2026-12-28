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
  <PageContainer wide>
    <PageHeader title="Home" :subtitle="today" />
    <div class="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
      <FinanceWidget />
      <div class="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <MealPrepWidget />
        <RecipesWidget />
      </div>
    </div>
  </PageContainer>
</template>
