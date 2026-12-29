<script setup lang="ts">
import AddButton from '@/components/layout/AddButton.vue'
</script>

<template>
  <AddButton label="Add transaction" :to="{ name: 'transaction-edit' }" />
</template>
