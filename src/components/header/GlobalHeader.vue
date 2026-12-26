<script setup lang="ts">
import AccountButton from './AccountButton.vue'
import PrimaryNav from './PrimaryNav.vue'
import ThemeSelect from './ThemeSelect.vue'
</script>

<template>
  <div class="flex flex-row items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-5">
    <RouterLink to="/" class="font-title text-primary text-2xl font-semibold"> HomeHub </RouterLink>
    <PrimaryNav />
    <div class="flex gap-2">
      <PrimaryNav placement="mobile" />
      <AccountButton />
      <ThemeSelect />
    </div>
  </div>
</template>
