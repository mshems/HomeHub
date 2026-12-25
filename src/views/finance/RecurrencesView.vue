<script setup lang="ts">
const { getRecurringTransactionList } = await import('@/composables/transactions')
const recurrences = getRecurringTransactionList()
</script>

<template>
  <div ref="containerEl" class="container flex max-w-[800px] flex-col gap-3 py-8">
    <div ref="contentEl" class="flex flex-col gap-3 overflow-hidden">Recurrences</div>
    {{ recurrences }}
  </div>
</template>
