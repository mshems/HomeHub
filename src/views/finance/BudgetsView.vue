<script setup lang="ts">
import { useSpendingBudget, getBudgetsList } from '@/composables/budgets'

const spendingBudget = useSpendingBudget()
const budgetsList = getBudgetsList()
</script>

<template>
  <div ref="containerEl" class="container flex max-w-[800px] flex-col gap-3 py-8">
    <div ref="contentEl" class="flex flex-col gap-3 overflow-hidden">Budgets</div>
    {{ budgetsList }}
  </div>
</template>
