<script setup lang="ts">
import AccountButton from './AccountButton.vue'
import AppLogo from './AppLogo.vue'
import PrimaryNav from './PrimaryNav.vue'
import ThemeSelect from './ThemeSelect.vue'
</script>

<template>
  <div class="flex flex-row items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-5">
    <RouterLink
      to="/"
      class="font-title text-primary flex items-center gap-2 text-2xl font-semibold"
    >
      <AppLogo class="h-6 w-auto shrink-0" />
      Monolith
    </RouterLink>
    <PrimaryNav />
    <div class="flex gap-2">
      <PrimaryNav placement="mobile" />
      <AccountButton />
      <ThemeSelect />
    </div>
  </div>
</template>
